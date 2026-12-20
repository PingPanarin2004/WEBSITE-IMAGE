<?php
if (!isset($db)) { http_response_code(404); exit; }
require_once dirname(realpath(__DIR__),2).'/vendor/autoload.php';

function runSql(PDO $db,string $sql,...$values): PDOStatement {
    $stmt=$db->prepare($sql);
    $stmt->execute($values);
    return $stmt;
}
function auditChange(PDO $db,int $uid,string $action,string $target,string $before,string $after): void {
    $db->prepare("INSERT INTO audit(dataset,uid,action,target,previousValue,newValue) VALUES('demo',?,?,?,?,?)")
        ->execute([$uid,$action,$target,$before,$after]);
}
function localKey(): string {
    $key=file_get_contents(dirname(realpath(__DIR__),2).'/.photosort-key');
    if (strlen($key)!==32) throw new RuntimeException();
    return $key;
}
function sealSetting(string $value,string $context): string {
    $iv=random_bytes(12);
    $data=openssl_encrypt($value,'aes-256-gcm',localKey(),OPENSSL_RAW_DATA,$iv,$tag,$context);
    if ($data===false) throw new RuntimeException();
    return base64_encode($iv.$tag.$data);
}
function openSetting(string $sealed,string $context): string {
    $raw=base64_decode($sealed,true);
    $result=openssl_decrypt(substr($raw,28),'aes-256-gcm',localKey(),OPENSSL_RAW_DATA,
        substr($raw,0,12),substr($raw,12,16),$context);
    if ($result===false) throw new RuntimeException();
    return $result;
}
function accountPrefs(PDO $db,int $id): array {
    return runSql($db,"SELECT * FROM account_settings WHERE dataset='demo' AND uid=?",$id)->fetch(PDO::FETCH_ASSOC) ?: [];
}
function checkOtp(PDO $db,int $uid,string $code): bool {
    $prefs=accountPrefs($db,$uid);
    if (empty($prefs['mfa']) || !preg_match('/^\d{6}$/D',$code)) return false;
    $otp=OTPHP\TOTP::createFromSecret(openSetting($prefs['mfa'],"mfa:$uid"));
    $now=time();
    if (!$otp->verify($code,$now)) return false;
    $step=intdiv($now,30);
    return runSql($db,"UPDATE account_settings SET lastStep=? WHERE dataset='demo' AND uid=?
        AND (lastStep IS NULL OR lastStep<?) AND mfa=?",$step,$uid,$step,$prefs['mfa'])->rowCount()===1;
}
function deviceLabel(): string {
    $ua=$_SERVER['HTTP_USER_AGENT']??'';
    $browser=match(true){
        str_contains($ua,'Edg/')=>'Edge',str_contains($ua,'Firefox/')=>'Firefox',
        str_contains($ua,'Chrome/')=>'Chrome',str_contains($ua,'Safari/')=>'Safari',default=>'Browser'
    };
    foreach(['Android','iPhone','iPad','Windows','Macintosh','Linux'] as $os)
        if(str_contains($ua,$os))return "$browser · $os";
    return $browser;
}
function finishLogin(PDO $db,array $user,string $version,string $method): never {
    $uid=$user['id'];
    $current=runSql($db,"SELECT passwordHash FROM users WHERE dataset='demo' AND id=?",$uid)->fetchColumn();
    if (!$current || !hash_equals(hash('sha256',$current),$version))respond(['error'=>'expired'],401);
    $expires=time()+1800;
    $device=bin2hex(random_bytes(32));
    runSql($db,"DELETE FROM devices WHERE expires<=? OR token=?",time(),$_SESSION['device']??'');
    runSql($db,"INSERT INTO devices(dataset,uid,token,label,expires) VALUES('demo',?,?,?,?)",$uid,$device,deviceLabel(),$expires);
    runSql($db,"INSERT INTO logins(dataset,uid,method,success) VALUES('demo',?,?,1)",$uid,$method);
    session_regenerate_id(true);
    $_SESSION=compact('user','version','expires','device');
    respond(['user'=>$user]);
}
function startLogin(PDO $db,array $user,string $method,bool $demo): never {
    $version=hash('sha256',$user['passwordHash']);
    unset($user['passwordHash']);
    $mfa=!empty(accountPrefs($db,$user['id'])['mfa']);
    if (!$mfa && !$demo)finishLogin($db,$user,$version,$method);
    $code=$mfa?null:(string)random_int(100000,999999);
    $_SESSION['pending']=compact('user','version','method','mfa','code')+['until'=>time()+300,'tries'=>5];
    respond($mfa?['mfa'=>true]:['demoCode'=>$code]);
}

function passkey(PDO $db,string $action,array $user,array $body): never {
    if ($_SERVER['HTTP_HOST']!=='localhost')respond(['error'=>'localhost'],400);
    $wa=new lbuchs\WebAuthn\WebAuthn('PhotoSort','localhost',['none'],true);
    $uid=$user['id'];
    $prefs=accountPrefs($db,$uid);
    $register=str_starts_with($action,'register');
    if (!$register && empty($prefs['credential']))respond(['error'=>'noKey'],400);
    if (str_ends_with($action,'Start')) {
        $args=$register
            ?$wa->getCreateArgs('photosort-demo-'.$uid,$user['email'],$user['firstName'],90,true,true)
            :$wa->getGetArgs([$prefs['credential']],90,true,true,true,true,true,true);
        $_SESSION['webauthn']=['uid'=>$uid,'register'=>$register,'until'=>time()+100,
            'challenge'=>$wa->getChallenge()->getBinaryString(),'version'=>hash('sha256',$user['passwordHash'])];
        respond(['options'=>$args->publicKey]);
    }
    $state=$_SESSION['webauthn']??null;
    unset($_SESSION['webauthn']);
    if (!$state || $state['uid']!==$uid || $state['until']<time() || $state['register']!==$register
        || $state['version']!==hash('sha256',$user['passwordHash']))respond(['error'=>'expired'],401);
    $decode=static fn($name)=>base64_decode((string)($body[$name]??''),true);
    $client=$decode('clientDataJSON');
    $meta=json_decode($client,true);
    if (($meta['origin']??'')!=='http://localhost' || !empty($meta['crossOrigin']))respond(['error'=>'passkey'],400);
    try {
        if ($register) {
            $result=$wa->processCreate($client,$decode('attestationObject'),$state['challenge'],true,true);
            runSql($db,"UPDATE account_settings SET credential=?,publicKey=?,counter=? WHERE dataset='demo' AND uid=?",
                $result->credentialId,$result->credentialPublicKey,$wa->getSignatureCounter(),$uid);
            recordActivity($db,$uid,'passkey');
            respond(['ok'=>true]);
        }
        if (!hash_equals($prefs['credential'],$decode('rawId')))respond(['error'=>'passkey'],400);
        $wa->processGet($client,$decode('authenticatorData'),$decode('signature'),$prefs['publicKey'],
            $state['challenge'],$prefs['counter']?:null,true,true);
        runSql($db,"UPDATE account_settings SET counter=? WHERE dataset='demo' AND uid=?",$wa->getSignatureCounter(),$uid);
    } catch(Throwable $e) { respond(['error'=>'passkey'],400); }
    startLogin($db,$user,'passkey',false);
}
