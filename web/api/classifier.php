<?php
const DEFAULT_GROUPING=['002'=>'O02','CUP'=>'ABB CUB','JETFAN'=>'CI','JET-FAN'=>'CI','JTFAN'=>'CI','JF'=>'CI','LAB'=>'QA Tower'];
function groupingRules(PDO $db): array {
    $data=$db->query("SELECT rules,revision FROM grouping_rules WHERE dataset='demo'")->fetch(PDO::FETCH_ASSOC);
    return ['rules'=>json_decode($data['rules'],true,512,JSON_THROW_ON_ERROR),'revision'=>(int)$data['revision']];
}
function classifyPhoto(array $item,array $rules): array {
    $name=(string)($item['fileName'] ?? '');
    // Read the nearest parent first. Never use an archive path as a storage path.
    $source=substr((string)($item['sourcePath']??''),0,2048);
    $parents=explode('/',$source);
    array_pop($parents);
    $name.=' '.implode(' ',array_reverse($parents));
    $prefix=implode('|',array_map('preg_quote',array_keys($rules)));
    $pattern="([0-9]{3}|O[0-9]{2}|$prefix)-([0-9]{3})-([A-Z]{1,6}[0-9]{1,6}|[0-9]{3,6})(?:-EE(?:-(?!GRAPHIC|IVIVA|ONSITE|WORK|RELAY|POINT[0-9])[A-Z0-9]{1,12})*)?";
    preg_match("/(?<![A-Z0-9])($pattern)(?![A-Z0-9])/i",$name,$match);
    $manual=trim((string)($item['code'] ?? ''));
    $code=strtoupper(isset($item['code']) ? $manual : ($match[1] ?? ''));
    $valid=strlen($code)<=100 && preg_match("/^$pattern$/D",$code,$parts);
    preg_match('/(?<![A-Z0-9])(relay|point|ch)[ _-]*([A-Z]?[0-9]+)(?![A-Z0-9])/i',$name,$relay);
    $point=trim((string)($item['point'] ?? (isset($relay[2])?ucfirst(strtolower($relay[1])).' '.strtoupper($relay[2]):'')));
    $pointOk=$point==='' || (preg_match('/^[\pL\pM0-9 _-]{1,40}$/uD',$point)
        && !preg_match('/^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])$/iD',$point));
    $hits=[];
    foreach (['Graphic'=>'graphic','IVIVA'=>'iviva','Onsite'=>'on[ _-]?site|work[ _-]?site'] as $key=>$words) {
        if(preg_match("/$words/i",$name)) $hits[]=$key;
    }
    $system=str_starts_with($code,'CUP-') || preg_match('/^(JET-?FAN|JTFAN|JF)-/',$code);
    $category=$item['category'] ?? ($hits[0] ?? ($system?'Onsite':'IVIVA'));
    if (!in_array($category,['Graphic','IVIVA','Onsite'],true)) $category='Onsite';
    $score=!$valid ? 0.35 : (count($hits)>1 ? 0.55 : ($hits ? 0.98 : ($system || str_contains($code,'-EE-') ? 0.84 : 0.65)));
    $needsCode=!$valid || ($score<0.70 && $manual==='');
    if (!$needsCode && $manual!=='') $score=1;
    if (isset($item['visualScore']) && is_numeric($item['visualScore']) && isset($item['category'])) {
        $score=max(0,min(1,(float)$item['visualScore']));
        $needsCode=!$valid;
    }
    $folder=$building=null;
    if ($valid && $pointOk) {
        [,$base,$floor,$room]=$parts;
        $building=$rules[$base] ?? $base;
        if ($system) {
            $folder="$building/$code/".($point!==''?"$point/":'');
        } else {
            $folder="$building/".match($category) {
                'Graphic'=>'Graphic/',
                'IVIVA'=>'IVIVA/Floor '.(int)$floor."/$room/",
                'Onsite'=>'Work site/'
            };
        }
    }
    return compact('code','point','category','score','building','folder','needsCode','pointOk');
}


