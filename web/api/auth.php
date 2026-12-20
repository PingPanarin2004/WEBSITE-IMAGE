<?php
// Local preview only. Never issue demo challenges for registered accounts.
ini_set('display_errors', '0');
header('Content-Type: application/json');
header('Cache-Control: no-store');
function respond(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data);
    exit;
}
function recordActivity(PDO $db, int $uid, string $type, string $detail=''): void {
    $stmt=$db->prepare("INSERT INTO activity(dataset,uid,type,detail) VALUES('demo',?,?,?)");
    $stmt->execute([$uid,$type,$detail]);
}
$multipart = str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data;');
if (!in_array($_SERVER['REMOTE_ADDR'], ['127.0.0.1','::1'], true)
    || !in_array($_SERVER['HTTP_HOST'], ['localhost','127.0.0.1'], true)
    || $_SERVER['REQUEST_METHOD'] !== 'POST'
    || (!$multipart && ($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json')
    || ($_SERVER['HTTP_ORIGIN'] ?? '') !== 'http://'.$_SERVER['HTTP_HOST']) {
    respond(['error'=>'local'],403);
}
session_name('photosort_demo');
session_start(['use_strict_mode'=>1,'cookie_httponly'=>1,'cookie_samesite'=>'Strict',
    'cookie_path'=>dirname(dirname($_SERVER['SCRIPT_NAME'])).'/']);
$body = $multipart ? $_POST : json_decode(file_get_contents('php://input'), true);
$action = $multipart ? 'upload' : ($body['action'] ?? '');
$lab=in_array($_GET['lab']??'', ['sync','report','review'],true);
if ($lab) $action=$_GET['lab'];
if (($_SESSION['expires'] ?? PHP_INT_MAX) < time()) $_SESSION = [];
try {
    $db = new PDO('mysql:host=127.0.0.1;port=3306;dbname=photosort;charset=utf8mb4',
        getenv('PHOTOSORT_DB_USER') ?: 'root', (string)getenv('PHOTOSORT_DB_PASSWORD'),
        [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES=>false]);
    require __DIR__.'/security.php';
    if ($action==='logout') {
        runSql($db,'DELETE FROM devices WHERE token=?',$_SESSION['device']??'');
        $_SESSION=[];
        session_destroy();
        respond(['user'=>null]);
    }
    $log = $db->prepare("INSERT INTO logins(dataset,uid,method,success) VALUES('demo',?,?,?)");
    $settings=in_array($action,['settings','changePassword','registerStart','registerFinish','removeKey','mfaStart','mfaEnable','mfaDisable','revoke','botSave','botTest','deleteAccount'],true);
    $browse=in_array($action,['photo','photoSave','photoDelete','photoZip'],true);
    $admin=in_array($action,['adminData','adminUser','adminRules','adminExport','adminZip'],true);
    if ($lab || $admin || $settings || $browse || in_array($action,['status','finishWelcome','dashboard','profile','classify','upload'],true)) {
        if (isset($_SESSION['user'])) {
            $query = $db->prepare("SELECT passwordHash,role,firstName,lastName,email FROM users WHERE dataset='demo' AND id=?");
            $query->execute([$_SESSION['user']['id']]);
            $row=$query->fetch(PDO::FETCH_ASSOC);
            if (!$row || ($_SESSION['version'] ?? '') !== hash('sha256',$row['passwordHash'])
                || !runSql($db,"SELECT 1 FROM devices WHERE dataset='demo' AND uid=? AND token=? AND expires>?",
                    $_SESSION['user']['id'],$_SESSION['device']??'',time())->fetchColumn()) $_SESSION=[];
            else {
                $_SESSION['user']['role']=$row['role'];
                $_SESSION['user']['firstName']=$row['firstName'];
                $_SESSION['user']['lastName']=$row['lastName'];
                $_SESSION['user']['email']=$row['email'];
            }
        }
        if (!isset($_SESSION['user'])) respond(['user'=>null],$action==='status'?200:401);
        $uid=$_SESSION['user']['id'];
        if ($action==='finishWelcome') {
            $finish=$db->prepare("INSERT INTO onboarding(dataset,uid) VALUES('demo',?) ON DUPLICATE KEY UPDATE uid=uid");
            $finish->execute([$uid]);
        }
        $seen=$db->prepare("SELECT 1 FROM onboarding WHERE dataset='demo' AND uid=?");
        $seen->execute([$uid]);
        $_SESSION['user']['onboarded']=(bool)$seen->fetchColumn();
        if ($action==='dashboard' && ($body['page']??'')==='app/admin' && $_SESSION['user']['role']!=='admin') {
            respond(['user'=>$_SESSION['user'],'photos'=>[],'logins'=>[]]);
        }
        if ($admin || $lab) {
            if ($_SESSION['user']['role']!=='admin') respond(['error'=>'permission'],403);
            if ($lab) require __DIR__.'/lab.php';
            if ((string)($body['owner']??'')!==(string)$uid) respond(['error'=>'session'],401);
            if ($action==='adminZip') require __DIR__.'/browse.php';
            require __DIR__.'/admin.php';
        }
        if ($settings) require __DIR__.'/settings.php';
        if ($browse) {
            if (!$_SESSION['user']['onboarded'] || (string)($body['owner'] ?? '')!==(string)$uid) respond(['error'=>'session'],401);
            if ($_SESSION['user']['role']==='viewer' && !in_array($action,['photo','photoZip'],true)) respond(['error'=>'permission'],403);
            session_write_close();
            require __DIR__.'/browse.php';
        }
        if ($action==='classify' || $action==='upload') {
            if (!$_SESSION['user']['onboarded'] || $_SESSION['user']['role']==='viewer') respond(['error'=>'permission'],403);
            require __DIR__.'/upload.php';
        }
        if (in_array($action,['dashboard','profile'],true) && $_SESSION['user']['onboarded']) {
            $page=$body['page']??'';
            if (in_array($page,['app','app/upload','app/browse','app/buildings','app/profile','app/settings','app/admin','account'],true)) {
                recordActivity($db,$uid,'page','#/'.$page);
            }
            $photos=$db->prepare("SELECT id,fileName,indexCode,point,category,folderPath,buildingFolder,confidence,
                UNIX_TIMESTAMP(uploadedAt) AS ts, seedKey IS NOT NULL AS sample
                FROM photos WHERE dataset='demo' AND uid=? ORDER BY uploadedAt DESC,id DESC");
            $photos->execute([$uid]);
            $events=$db->prepare("SELECT method,success,UNIX_TIMESTAMP(ts) AS ts FROM logins
                WHERE dataset='demo' AND uid=? ORDER BY ts DESC,id DESC".($action==='profile'?'':' LIMIT 6'));
            $events->execute([$uid]);
            $result=['user'=>$_SESSION['user'],'photos'=>$photos->fetchAll(PDO::FETCH_ASSOC),
                'logins'=>$events->fetchAll(PDO::FETCH_ASSOC)];
            if ($action==='profile') {
                $activity=$db->prepare("SELECT type,detail,UNIX_TIMESTAMP(ts) AS ts,id FROM activity
                    WHERE dataset='demo' AND uid=?
                    UNION ALL SELECT 'welcome','',UNIX_TIMESTAMP(completedAt),0 FROM onboarding
                    WHERE dataset='demo' AND uid=? ORDER BY ts DESC,id DESC");
                $activity->execute([$uid,$uid]);
                $result['activity']=$activity->fetchAll(PDO::FETCH_ASSOC);
            }
            respond($result);
        }
        respond(['user'=>$_SESSION['user']]);
    }
    if ($action === 'verify') {
        $pending = $_SESSION['pending'] ?? null;
        if (!$pending || $pending['until'] <= time()) {
            unset($_SESSION['pending']);
            respond(['error'=>'expired'],401);
        }
        $user = $pending['user'];
        $ok = !empty($pending['mfa']) ? checkOtp($db,$user['id'],(string)($body['code']??'')) :
            (empty(accountPrefs($db,$user['id'])['mfa']) && $pending['code'] === ($body['code'] ?? ''));
        if (!$ok) {
            $log->execute([$user['id'],$pending['method'],0]);
            if (--$_SESSION['pending']['tries'] <= 0) {
                unset($_SESSION['pending']);
                respond(['error'=>'expired'],401);
            }
            respond(['error'=>'code'],401);
        }
        finishLogin($db,$user,$pending['version'],$pending['method']);
    }
    unset($_SESSION['pending']);
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = is_string($body['password'] ?? null) ? $body['password'] : '';
    $demo = in_array($email,['member@example.test','admin@example.test'],true);
    if ($action === 'requestReset' || $action === 'resetPassword') {
        require __DIR__.'/reset.php';
    }
    if ($action === 'signup') {
        foreach (['firstName','lastName'] as $key) {
            $name = is_string($body[$key] ?? null) ? trim($body[$key]) : '';
            if (!preg_match('/^[^\p{C}]{1,80}$/uD',$name)) respond(['error'=>$key],422);
            $names[$key] = $name;
        }
        if (strlen($email)>254 || !filter_var($email,FILTER_VALIDATE_EMAIL)) respond(['error'=>'email'],422);
        if ($demo) respond(['error'=>'duplicate'],409);
        if (strlen($password)>72 || !preg_match('/^[^\x00]{8,}$/uD',$password)) respond(['error'=>'password'],422);
        if ($password !== ($body['confirm'] ?? null)) respond(['error'=>'confirm'],422);
        if (($body['terms'] ?? false)!==true) respond(['error'=>'terms'],422);
        $insert=$db->prepare("INSERT INTO users(dataset,firstName,lastName,email,role,passwordHash)
            VALUES('demo',?,?,?,'member',?)");
        try {
            $db->beginTransaction();
            $insert->execute([$names['firstName'],$names['lastName'],$email,password_hash($password,PASSWORD_DEFAULT)]);
            recordActivity($db,(int)$db->lastInsertId(),'signup');
            $db->commit();
        } catch (PDOException $e) {
            if ($db->inTransaction()) $db->rollBack();
            if (($e->errorInfo[1] ?? 0) === 1062) respond(['error'=>'duplicate'],409);
            throw $e;
        }
        respond(['created'=>true],201);
    }
    $keyLogin=in_array($action,['passkeyStart','passkeyFinish'],true);
    if (!$keyLogin && !in_array($action,['password','email','google-demo'],true)) respond(['error'=>'invalid'],400);
    if (!$demo && !$keyLogin && $action!=='password') respond(['error'=>'account'],401);
    $query = $db->prepare("SELECT id,email,firstName,role,passwordHash, (o.uid IS NOT NULL) AS onboarded
        FROM users u LEFT JOIN onboarding o ON o.dataset=u.dataset AND o.uid=u.id
        WHERE u.dataset='demo' AND email=?");
    $query->execute([$email]);
    $user = $query->fetch(PDO::FETCH_ASSOC);
    if (!$user) respond(['error'=>'password'],401);
    $user['onboarded']=(bool)$user['onboarded'];
    if ($keyLogin) passkey($db,$action,$user,$body);
    if ($action === 'password' && (strlen($password)>72 || str_contains($password,"\0") || !password_verify($password,$user['passwordHash']))) {
        $log->execute([$user['id'],$action,0]);
        respond(['error'=>'password'],401);
    }
    startLogin($db,$user,$action,$demo);
} catch (Throwable $error) {
    respond(['error'=>'server'],503);
}
