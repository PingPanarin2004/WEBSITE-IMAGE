<?php
function labCounts(PDO $db): array {
    $counts=[];
    foreach (['users','photos','logins','activity','audit'] as $table) {
        $counts[$table]=(int)$db->query("SELECT COUNT(*) FROM $table WHERE dataset='demo'")->fetchColumn();
    }
    return $counts;
}
