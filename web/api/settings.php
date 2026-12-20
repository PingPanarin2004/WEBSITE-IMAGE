<?php
if (!isset($db,$uid,$settings) || !$settings) { http_response_code(404); exit; }
if ((string)($body['owner']??'')!==(string)$uid) respond(['error'=>'session'],401);
runSql($db,"INSERT IGNORE INTO account_settings(dataset,uid) VALUES('demo',?)",$uid);
$prefs=accountPrefs($db,$uid);
$current=$_SESSION['device'];
if ($action==='settings') {
    $devices=runSql($db,"SELECT id,label,expires,token=? AS isCurrent FROM devices
        WHERE dataset='demo' AND uid=? AND expires>? ORDER BY isCurrent DESC,expires DESC",$current,$uid,time());
    respond(['devices'=>$devices->fetchAll(PDO::FETCH_ASSOC),'mfa'=>!empty($prefs['mfa']),
        'hasKey'=>!empty($prefs['credential']),'botUrl'=>$prefs['botUrl']??'','hasBotKey'=>!empty($prefs['botKey'])]);
}
if ($action==='revoke') {
    runSql($db,"DELETE FROM devices WHERE uid=? AND dataset='demo' AND id=? AND token<>?",$uid,(int)$body['id'],$current);
    respond(['ok'=>true]);
}
if ($action==='botSave' || $action==='botTest') {
    $url=trim((string)($body['url']??''));
    $key=trim((string)($body['apiKey']??''));
    if ($url==='' && $action==='botSave' && $key==='') {
        runSql($db,"UPDATE account_settings SET botUrl=NULL,botKey=NULL WHERE dataset='demo' AND uid=?",$uid);
        respond(['ok'=>true]);
    }
    $parts=parse_url($url);
    if (!filter_var($url,FILTER_VALIDATE_URL) || ($parts['scheme']??'')!=='https' || isset($parts['user'])
        || isset($parts['fragment']) || ($parts['port']??443)!==443 || !preg_match('/^[a-z0-9.-]+$/iD',$parts['host'])
        || strlen($url)>2048 || strlen($key)>4096 || preg_match('/[\x00-\x1f]/',$key)) respond(['error'=>'url'],422);
    if ($key==='' && $url===$prefs['botUrl'] && $prefs['botKey'] && empty($body['clearKey']))
        $key=openSetting($prefs['botKey'],"bot:$uid");
    if ($action==='botSave') {
        runSql($db,"UPDATE account_settings SET botUrl=?,botKey=? WHERE dataset='demo' AND uid=?",
            $url,$key===''?null:sealSetting($key,"bot:$uid"),$uid);
        recordActivity($db,$uid,'bot');
        respond(['ok'=>true]);
    }
    $host=$parts['host'];
    if (filter_var($host,FILTER_VALIDATE_IP) || !preg_match('/\.[a-z]{2,}$/iD',$host))respond(['error'=>'url'],422);
    $ip=gethostbyname($host);
    if (!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4|FILTER_FLAG_GLOBAL_RANGE)) respond(['error'=>'url'],422);
    $ch=curl_init($url);
    curl_setopt_array($ch,[CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,CURLOPT_RESOLVE=>["$host:443:$ip"],
        CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROXY=>'',CURLOPT_TIMEOUT=>7,CURLOPT_CONNECTTIMEOUT=>4,
        CURLOPT_HTTPHEADER=>$key!==''?['Authorization: Bearer '.$key]:[],
        CURLOPT_WRITEFUNCTION=>static fn($ch,$part)=>strlen($part)]);
    $ok=curl_exec($ch);
    $status=curl_getinfo($ch,CURLINFO_RESPONSE_CODE);
    if (!$ok || $status<200 || $status>=300)respond(['error'=>'connection','status'=>$status],422);
    respond(['ok'=>true,'status'=>$status]);
}
if ($action==='registerFinish') passkey($db,$action,['id'=>$uid]+$row,$body);
if ($action==='mfaEnable') {
    $pending=$_SESSION['enroll']??null;
    if (!$pending || $pending['uid']!==$uid || $pending['expires']<time() || $prefs['mfa'])respond(['error'=>'expired'],422);
    if (!OTPHP\TOTP::createFromSecret($pending['secret'])->verify((string)($body['code']??'')))respond(['error'=>'code'],422);
    runSql($db,"UPDATE account_settings SET mfa=?,lastStep=NULL WHERE dataset='demo' AND uid=? AND mfa IS NULL",
        sealSetting($pending['secret'],"mfa:$uid"),$uid);
    unset($_SESSION['enroll']);
    runSql($db,"DELETE FROM devices WHERE uid=? AND token<>?",$uid,$current);
    recordActivity($db,$uid,'mfaEnable');
    respond(['ok'=>true]);
}
$password=(string)($body['current']??'');
if (strlen($password)>72 || str_contains($password,"\0") || !password_verify($password,$row['passwordHash'])) respond(['error'=>'current'],422);
if (!empty($prefs['mfa']) && !checkOtp($db,$uid,(string)($body['code']??'')))respond(['error'=>'code'],422);
if ($action==='registerStart')passkey($db,$action,['id'=>$uid]+$row,$body);
if ($action==='removeKey') {
    runSql($db,"UPDATE account_settings SET publicKey=NULL,credential=NULL,counter=NULL WHERE dataset='demo' AND uid=?",$uid);
    recordActivity($db,$uid,'removeKey');
    respond(['ok'=>true]);
}
if ($action==='mfaStart' && !$prefs['mfa']) {
    $otp=OTPHP\TOTP::generate(null,20);
    $otp->setLabel($row['email']);
    $otp->setIssuer('PhotoSort');
    $secret=$otp->getSecret();
    $qr=Endroid\QrCode\QrCode::create($otp->getProvisioningUri())->setSize(240)->setMargin(12);
    $image=(new Endroid\QrCode\Writer\SvgWriter())->write($qr)->getDataUri();
    $_SESSION['enroll']=['uid'=>$uid,'secret'=>$secret,'expires'=>time()+300];
    respond(['secret'=>$secret,'qr'=>$image]);
}
if ($action==='mfaDisable' && $prefs['mfa']) {
    runSql($db,"UPDATE account_settings SET mfa=NULL,lastStep=NULL WHERE dataset='demo' AND uid=?",$uid);
    recordActivity($db,$uid,'mfaDisable');
    respond(['ok'=>true]);
}
if ($action==='changePassword') {
    $new=(string)($body['password']??'');
    if (strlen($new)>72 || !preg_match('/^[^\x00]{8,}$/uD',$new))respond(['error'=>'password'],422);
    if ($new!==($body['confirm']??''))respond(['error'=>'confirm'],422);
    if ($new===$password)respond(['error'=>'same'],422);
    $hash=password_hash($new,PASSWORD_DEFAULT);
    $db->beginTransaction();
    $changed=runSql($db,"UPDATE users SET passwordHash=? WHERE dataset='demo' AND id=? AND BINARY passwordHash=?",$hash,$uid,$row['passwordHash']);
    if (!$changed->rowCount()) { $db->rollBack(); respond(['error'=>'session'],401); }
    runSql($db,"DELETE FROM devices WHERE uid=? AND token<>?",$uid,$current);
    recordActivity($db,$uid,'password');
    $db->commit();
    session_regenerate_id(true);
    $_SESSION['version']=hash('sha256',$hash);
    unset($_SESSION['enroll'],$_SESSION['pending'],$_SESSION['webauthn']);
    respond(['ok'=>true]);
}
if ($action==='deleteAccount') {
    if (strtolower(trim((string)($body['email']??'')))!==$row['email'])respond(['error'=>'email'],422);
    $base=dirname(realpath(__DIR__),2).'/photo-storage/demo';
    $dir=$base.'/'.(int)$uid;
    $trash=null;
    $db->beginTransaction();
    try {
        $admins=runSql($db,"SELECT id FROM users WHERE dataset='demo' AND role='admin' FOR UPDATE")->fetchAll(PDO::FETCH_COLUMN);
        if (count($admins)===1 && (int)$admins[0]===(int)$uid) {
            $db->rollBack();
            respond(['error'=>'lastAdmin'],409);
        }
        runSql($db,"DELETE FROM logins WHERE dataset='demo' AND uid=?",$uid);
        $deleted=runSql($db,"DELETE FROM users WHERE dataset='demo' AND id=? AND BINARY passwordHash=?",$uid,$row['passwordHash']);
        if (!$deleted->rowCount())throw new RuntimeException();
        if (is_dir($dir)) {
            if (is_link($dir) || realpath($dir)!==realpath($base).DIRECTORY_SEPARATOR.$uid)throw new RuntimeException();
            $target=$base.'/.deleted-'.bin2hex(random_bytes(12));
            if (!rename($dir,$target))throw new RuntimeException();
            $trash=$target;
        }
        $db->commit();
    } catch(Throwable $e) {
        if ($db->inTransaction())$db->rollBack();
        if ($trash)rename($trash,$dir);
        throw $e;
    }
    $_SESSION=[];
    session_destroy();
    if ($trash) {
        $items=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($trash,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($items as $item) {
            if ($item->isDir() && !$item->isLink())rmdir($item->getPathname());
            else unlink($item->getPathname());
        }
        unset($items);
        if (!rmdir($trash))respond(['error'=>'cleanup'],500);
    }
    respond(['ok'=>true]);
}
respond(['error'=>'invalid'],422);
