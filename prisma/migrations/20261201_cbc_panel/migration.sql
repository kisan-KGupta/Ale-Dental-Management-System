BEGIN;
CREATE TEMP TABLE cbc_member(name text, unit text, ref text, heading text, position int) ON COMMIT DROP;
INSERT INTO cbc_member VALUES
('Total Leukocytes Count','/cumm','4000 - 11000',NULL,0),
('Neutrophils','%','40 - 60','Differential Leukocytes Count',1),
('Lymphocytes','%','20 - 40','Differential Leukocytes Count',2),
('Monocytes','%','2 - 10','Differential Leukocytes Count',3),
('Eosinophils','%','1 - 6','Differential Leukocytes Count',4),
('Basophils','%','0 - 1','Differential Leukocytes Count',5),
('Haemoglobin','g/dl',NULL,NULL,6),
('Total RBC Count','million/cumm',NULL,NULL,7),
('Packed Cell Volume/Haematocrit','%',NULL,NULL,8),
('Mean Cell Volume','fl','80 - 101','RBC Indices',9),
('Mean Cell Haemoglobin',NULL,'27 - 32','RBC Indices',10),
('Mean Cell Haemoglobin Concentration','g/dl','31 - 37','RBC Indices',11),
('Platelets Count','/cumm','1,50,000 - 4,00,000',NULL,12);
INSERT INTO "LabPanel" ("id","branchId","name","updatedAt")
SELECT gen_random_uuid()::text,id,'CBC',now() FROM "Branch" WHERE active
ON CONFLICT ("branchId","name") DO NOTHING;
INSERT INTO "LabTest" ("id","branchId","name","department","unit","referenceRange","updatedAt")
SELECT gen_random_uuid()::text,b.id,m.name,'Haematology',m.unit,m.ref,now()
FROM "Branch" b CROSS JOIN cbc_member m WHERE b.active
ON CONFLICT ("branchId","name") DO NOTHING;
INSERT INTO "LabPanelTest" ("panelId","labTestId","branchId","subheading","position")
SELECT p.id,t.id,p."branchId",m.heading,m.position FROM "LabPanel" p
JOIN "LabTest" t ON t."branchId"=p."branchId"
JOIN cbc_member m ON t.name=m.name WHERE p.name='CBC'
ON CONFLICT ("panelId","labTestId") DO UPDATE SET subheading=excluded.subheading, position=excluded.position;
COMMIT;
