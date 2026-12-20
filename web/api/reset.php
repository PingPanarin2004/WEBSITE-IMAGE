<?php
if (!isset($db,$action)) { http_response_code(404); exit; }

// Resolve the XAMPP junction before choosing the local mail directory.
$folder = dirname(realpath(__DIR__), 2).DIRECTORY_SEPARATOR.'reset-mail';
function discardReset(): void {
    $file = $_SESSION['reset']['file'] ?? null;
    unset($_SESSION['reset']);
    if ($file && is_file($file)) unlink($file);
}
if ($action === 'requestReset') {
    if (!filter_var($email,FILTER_VALIDATE_EMAIL) || strlen($email)>254) respond(['error'=>'email'],422);
    if (time() < ($_SESSION['nextReset'] ?? 0)) respond(['error'=>'wait'],429);
    discardReset();
    $_SESSION['nextReset']=time()+30;
    $query=$db->prepare("SELECT id,passwordHash FROM users WHERE dataset='demo' AND email=?");
    $query->execute([$email]);
    $account=$query->fetch(PDO::FETCH_ASSOC);
    $code=(string)random_int(100000,999999);
    $ticket=bin2hex(random_bytes(6));
    $result=['ticket'=>$ticket];
    $proof=password_hash($code,PASSWORD_DEFAULT);
    if (!is_dir($folder) && !mkdir($folder,0700) && !is_dir($folder)) respond(['error'=>'server'],503);
    foreach (glob($folder.'/reset-*.txt') as $old) {
        if (preg_match('/^reset-[0-9a-f]{12}\.txt$/D',basename($old)) && filemtime($old)<=time()-300) unlink($old);
    }
    if ($account) {
        $file=null;
        if ($demo) {
            $result['demoCode']=$code;
        } else {
            $file=$folder.DIRECTORY_SEPARATOR."reset-$ticket.txt";
            if (file_put_contents($file,"PhotoSort reset code: $code\r\nValid for 5 minutes. Do not share.\r\n",LOCK_EX)===false)
                respond(['error'=>'server'],503);
        }
        $_SESSION['reset']=['id'=>$account['id'],'previous'=>$account['passwordHash'],
            'proof'=>$proof,'file'=>$file,'ticket'=>$ticket,'until'=>time()+300,'tries'=>5];
    }
    respond($result);
}

$pending=$_SESSION['reset'] ?? null;
if (!$pending || $pending['ticket']!==($body['ticket'] ?? null)) respond(['error'=>'expired'],401);
if ($pending['until']<=time()) {
    discardReset();
    respond(['error'=>'expired'],401);
}
if (strlen($password)>72 || !preg_match('/^[^\x00]{8,}$/uD',$password)) respond(['error'=>'password'],422);
if ($password!==($body['confirm'] ?? null)) respond(['error'=>'confirm'],422);
$code=$body['code'] ?? '';
if (!is_string($code) || !preg_match('/^[0-9]{6}$/D',$code) || !password_verify($code,$pending['proof'])) {
    if (--$_SESSION['reset']['tries']<=0) {
        discardReset();
        respond(['error'=>'expired'],401);
    }
    respond(['error'=>'code'],401);
}
if (password_verify($password,$pending['previous'])) respond(['error'=>'same'],422);
$update=$db->prepare("UPDATE users SET passwordHash=? WHERE dataset='demo' AND id=? AND BINARY passwordHash=?");
$db->beginTransaction();
$update->execute([password_hash($password,PASSWORD_DEFAULT),$pending['id'],$pending['previous']]);
discardReset();
if ($update->rowCount()!==1) {
    $db->rollBack();
    respond(['error'=>'expired'],401);
}
recordActivity($db,$pending['id'],'reset');
runSql($db,"DELETE FROM devices WHERE dataset='demo' AND uid=?",$pending['id']);
$db->commit();
$_SESSION=[];
session_regenerate_id(true);
respond(['changed'=>true]);
