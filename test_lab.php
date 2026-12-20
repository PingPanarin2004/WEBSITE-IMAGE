<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

// Capture the endpoint's normal response without ending the test process.
final class LabResponse extends RuntimeException {
    public function __construct(public array $data, int $status) {
        parent::__construct(json_encode($data, JSON_UNESCAPED_UNICODE), $status);
    }
}
function respond(array $data, int $status=200): never {
    throw new LabResponse($data, $status);
}
function requestLab(PDO $db, string $action, array $body, int $expected=200): array {
    $lab=true;
    $uid=1;
    try {
        require __DIR__.'/web/api/lab.php';
    } catch (LabResponse $response) {
        if ($response->getCode()!==$expected) throw $response;
        return $response->data;
    } finally {
        if ($db->inTransaction()) $db->rollBack();
    }
    throw new RuntimeException('No SQL Lab response');
}
function same(mixed $expected, mixed $actual): void {
    if ($actual!==$expected) {
        throw new RuntimeException('Expected '.json_encode($expected).', got '.json_encode($actual));
    }
}

try {
    $db=new PDO('mysql:host=127.0.0.1;port=3306;dbname=photosort;charset=utf8mb4',
        getenv('PHOTOSORT_DB_USER') ?: 'root', (string)getenv('PHOTOSORT_DB_PASSWORD'),
        [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES=>false]);
    require __DIR__.'/web/api/security.php';
    // Clone only definitions. All six temporary tables must exist before any DML.
    // They shadow the permanent tables only on this nonpersistent connection.
    foreach (['users','photos','activity','logins','reviews','audit'] as $table) {
        $ddl=$db->query("SHOW CREATE TABLE `$table`")->fetchColumn(1);
        $prefix="CREATE TABLE `$table`";
        if (!str_starts_with($ddl,$prefix)) throw new RuntimeException("Unexpected DDL for $table");
        // Temporary InnoDB tables keep indexes but do not support foreign keys.
        $definition=preg_replace('/,\s*CONSTRAINT [^\n]+ FOREIGN KEY [^\n]+/', '', substr($ddl,strlen($prefix)));
        $db->exec("CREATE TEMPORARY TABLE `$table`".$definition);
    }
    $db->exec("INSERT INTO users(id,dataset,firstName,lastName,email,role,passwordHash) VALUES
        (1,'demo','Lab','Admin','a@example.test','admin','unused'),
        (2,'demo','Empty','User','b@example.test','member','unused'),
        (3,'other','Other','User','c@example.test','member','unused')");
    $db->exec("INSERT INTO photos(id,dataset,uid,fileName,buildingFolder,category,indexCode,confidence,uploadedAt) VALUES
        (1,'demo',1,'ไฟ.jpg','O02','Graphic','002-026-CR33',0.700,'2025-01-01'),
        (2,'demo',1,'low.jpg','O02','Graphic','002-026-CR34',0.699,'2025-01-02'),
        (3,'demo',1,'unknown.jpg','O02','IVIVA',NULL,0.980,'2025-01-02'),
        (4,'demo',1,'relay.jpg','ABB CUB','Onsite','CUP-002-0007',0.910,'2025-01-04'),
        (5,'other',3,'other.jpg','O02','Graphic',NULL,0.100,'2025-01-05')");
    $db->exec("INSERT INTO activity(dataset,uid,type) VALUES
        ('demo',1,'page'),('demo',2,'page'),('demo',1,'upload'),('other',3,'upload')");
    $db->exec("INSERT INTO logins(dataset,uid,method,success) VALUES
        ('demo',1,'password',1),('other',3,'password',0)");
    $db->exec("INSERT INTO reviews(dataset,photo_id,status) VALUES ('other',1,'rejected')");
} catch (Throwable $e) {
    fwrite(STDERR,"Setup failed. Start XAMPP MySQL and run setup-mysql.php first.\n".$e->getMessage()."\n");
    exit(1);
}

$report=fn($key)=>requestLab($db,'report',['query'=>$key])['rows'];
$review=fn($id,$status,$code=200)=>requestLab($db,'review',['photo_id'=>$id,'status'=>$status],$code);
$tests=[
    'Sync counts and repeatability'=>function() use ($db) {
        $first=requestLab($db,'sync',[]);
        same(['users'=>2,'photos'=>4,'logins'=>1,'activity'=>3,'audit'=>0],$first['counts']);
        same(10,$first['items']);
        same($first,requestLab($db,'sync',[]));
    },
    'Photo order, Thai filename and dataset isolation'=>function() use ($report) {
        $rows=$report('photos');
        same([4,3,2,1],array_column($rows,'id'));
        same('ไฟ.jpg',$rows[3]['fileName']);
    },
    'Building and category totals'=>function() use ($report) {
        $groups=[];
        foreach ($report('groups') as $r) $groups[$r['buildingFolder'].'/'.$r['category']]=$r['photos'];
        same(['ABB CUB/Onsite'=>1,'O02/Graphic'=>2,'O02/IVIVA'=>1],$groups);
    },
    'Confidence below 0.700 or missing code'=>function() use ($report) {
        same([2,3],array_column($report('low'),'id'));
    },
    'Users with and without photos'=>function() use ($report) {
        same([1=>4,2=>0],array_column($report('users'),'photos','id'));
    },
    'Activity grouped by type'=>function() use ($report) {
        same(['page'=>2,'upload'=>1],array_column($report('activity'),'events','type'));
    },
    'Review LEFT JOIN ignores other datasets'=>function() use ($report) {
        same([null,null,null,null],array_column($report('reviews'),'status'));
    },
    'Confirm twice creates one audit entry'=>function() use ($review,$report) {
        $review(2,'confirmed');
        $result=$review(2,'confirmed');
        same(1,$result['counts']['audit']);
        same('confirmed',array_column($report('reviews'),'status','id')[2]);
    },
    'Replace decision and record previous status'=>function() use ($review,$db) {
        $review(4,'confirmed');
        $result=$review(4,'rejected');
        same(4,count($result['rows']));
        same('rejected',array_column($result['rows'],'status','id')[4]);
        same(['confirmed','rejected'],$db->query("SELECT previousValue,newValue FROM audit
            WHERE target='photo-4' ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_NUM));
    },
    'Reject invalid status, cross-dataset writes and unknown queries'=>function() use ($db,$review) {
        $before=requestLab($db,'report',['query'=>'reviews']);
        same('invalid',$review(1,'pending',422)['error']);
        same('missing',$review(5,'confirmed',404)['error']);
        same('query',requestLab($db,'report',['query'=>'unknown'],400)['error']);
        same($before,requestLab($db,'report',['query'=>'reviews']));
    }
];
$failed=0;
foreach ($tests as $name=>$test) {
    try {
        $test();
        echo "PASS  $name\n";
    } catch (Throwable $e) {
        $failed++;
        fwrite(STDERR,"FAIL  $name — ".$e->getMessage()."\n");
    }
}
echo 'Ran ',count($tests),' tests ',($failed?"FAILED ($failed)":'OK'),PHP_EOL;
exit($failed?1:0);
