-- Les clients de démonstration du profil « Actif » s'appellent désormais « Démo Dynamique NNN »
-- (EXT-242) : 200 comptes « Démo Actif 003 »… apparaissaient « Rien encore » sous le filtre
-- « Actifs » du suivi des apprenants. Seul le nom change ; le profil et l'historique restent.
UPDATE users SET display_name = 'Démo Dynamique ' || substring(display_name FROM 12)
WHERE is_demo AND display_name ~ '^Démo Actif [0-9]{3}$';
