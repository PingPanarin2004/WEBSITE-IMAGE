<?php
if (!isset($db,$uid,$action,$admin) || !$admin || ($_SESSION['user']['role']??'')!=='admin') {
    http_response_code(403);
    exit;
}
require_once __DIR__.'/classifier.php';

function rejectChange(PDO $db,string $error,int $status=422): never {
    if ($db->inTransaction()) $db->rollBack();
    respond(['error'=>$error],$status);
}

if ($action==='adminUser') {
    $target=(int)($body['target']??0);
    $role=$body['role']??'';
    $dept=trim((string)($body['department']??''));
    if (!in_array($role,['admin','member','viewer'],true) || !preg_match('/^[^\p{C}]{0,100}$/uD',$dept))
        rejectChange($db,'invalid');
    $db->beginTransaction();
    $admins=runSql($db,"SELECT id FROM users WHERE dataset='demo' AND role='admin' FOR UPDATE")->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array($uid,$admins))rejectChange($db,'permission',403);
    $old=runSql($db,"SELECT role,department FROM users WHERE dataset='demo' AND id=? FOR UPDATE",$target)->fetch(PDO::FETCH_ASSOC);
    if (!$old || $old['role']!==($body['oldRole']??null) || $old['department']!==($body['oldDept']??null))rejectChange($db,'stale',409);
    if ($old['role']==='admin' && $role!=='admin' && count($admins)<2)rejectChange($db,'lastAdmin',409);
    runSql($db,"UPDATE users SET role=?,department=? WHERE dataset='demo' AND id=?",$role,$dept,$target);
    foreach (['role'=>$role,'department'=>$dept] as $field=>$value) {
        if ($value!==$old[$field])auditChange($db,$uid,$field,"user-$target",$old[$field],$value);
    }
    $db->commit();
    respond(['ok'=>true]);
}

if ($action==='adminRules') {
    $rows=$body['rows']??[];
    if (!is_array($rows) || !$rows || count($rows)>100)rejectChange($db,'rules');
    $next=[];
    foreach ($rows as $i=>$pair) {
        $key=strtoupper(trim((string)($pair['prefix']??'')));
        $value=trim((string)($pair['building']??''));
        if (!preg_match('/^(?:[0-9]{3}|[A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*)$/D',$key)
            || strlen($key)>32 || isset($next[$key])
            || !preg_match('/^[\pL\pM0-9 _-]{1,60}$/uD',$value)
            || preg_match('/^(?:CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9]|Needs review)$/iD',$value))
            respond(['error'=>'rules','line'=>$i+1],422);
        $next[$key]=$value;
    }
    $db->beginTransaction();
    $before=runSql($db,"SELECT rules,revision FROM grouping_rules WHERE dataset='demo' FOR UPDATE")->fetch(PDO::FETCH_ASSOC);
    if ((int)$before['revision']!==($body['revision']??null))rejectChange($db,'stale',409);
    $json=json_encode($next,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
    runSql($db,"UPDATE grouping_rules SET rules=?,revision=revision+1 WHERE dataset='demo'",$json);
    auditChange($db,$uid,'rules','prefix',$before['rules'],$json);
    $db->commit();
    respond(['ok'=>true]);
}

function rows(PDO $db,string $sql): array {
    return $db->query($sql)->fetchAll(PDO::FETCH_ASSOC);
}
$export=$action==='adminExport';
$db->beginTransaction();
$users=rows($db,"SELECT u.id,u.firstName,u.lastName,u.email,u.role,u.department,
    COALESCE(p.photos,0) AS photos,COALESCE(l.logins,0) AS logins,
    NULLIF(GREATEST(COALESCE(l.seen,0),COALESCE(a.seen,0)),0) AS lastSeen
    FROM users u
    LEFT JOIN (SELECT uid,COUNT(*) photos FROM photos WHERE dataset='demo' GROUP BY uid) p ON p.uid=u.id
    LEFT JOIN (SELECT uid,COUNT(*) logins,UNIX_TIMESTAMP(MAX(ts)) seen FROM logins WHERE dataset='demo' AND success=1 GROUP BY uid) l ON l.uid=u.id
    LEFT JOIN (SELECT uid,UNIX_TIMESTAMP(MAX(ts)) seen FROM activity WHERE dataset='demo' GROUP BY uid) a ON a.uid=u.id
    WHERE u.dataset='demo' ORDER BY u.id");
$logins=rows($db,"SELECT uid,method,success,UNIX_TIMESTAMP(ts) ts FROM logins WHERE dataset='demo' ORDER BY id DESC");
$activity=rows($db,"SELECT uid,type,detail,UNIX_TIMESTAMP(ts) ts FROM activity WHERE dataset='demo' ORDER BY id DESC");
$audit=rows($db,"SELECT uid,action,target,previousValue,newValue,UNIX_TIMESTAMP(ts) ts FROM audit WHERE dataset='demo' ORDER BY id DESC");
$grouping=groupingRules($db);
$result=compact('users','logins','activity','audit','grouping');
if ($export) {
    $result['dataset']='demo';
    $result['exportedAt']=gmdate('c');
    $result['photos']=rows($db,"SELECT id,uid,fileName,indexCode,point,category,folderPath,buildingFolder,confidence,
        UNIX_TIMESTAMP(uploadedAt) uploadedAt,seedKey FROM photos WHERE dataset='demo' ORDER BY id");
    $result['onboarding']=rows($db,"SELECT uid,UNIX_TIMESTAMP(completedAt) completedAt FROM onboarding WHERE dataset='demo'");
    auditChange($db,$uid,'backupJson','metadata','',(string)count($result['photos']));
} else {
    $result['defaults']=DEFAULT_GROUPING;
    $result['stats']=$db->query("SELECT COUNT(*) photos,COUNT(DISTINCT buildingFolder) buildings,
        COUNT(DISTINCT category) categories,COALESCE(SUM(confidence<0.70 OR indexCode IS NULL),0) pending
        FROM photos WHERE dataset='demo'")->fetch(PDO::FETCH_ASSOC);
}
$db->commit();
respond($result);
