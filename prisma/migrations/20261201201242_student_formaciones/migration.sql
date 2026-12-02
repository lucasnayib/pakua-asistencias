-- CreateTable
CREATE TABLE "StudentFormacion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "formacion" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudentFormacion_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- DataMigration: copia Student.formacion (un solo valor) a una fila de StudentFormacion por
-- alumno, antes de que la columna vieja se borre más abajo.
INSERT INTO "StudentFormacion" ("id", "studentId", "formacion", "createdAt")
SELECT lower(hex(randomblob(16))), "id", "formacion", CURRENT_TIMESTAMP
FROM "Student"
WHERE "formacion" IS NOT NULL AND "formacion" != '';

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Student" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "adminId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "photoUrl" TEXT,
    "graduacion" TEXT,
    "evaluationDate" TEXT,
    "graduacionDelivered" BOOLEAN NOT NULL DEFAULT false,
    "graduacionDeliveredAt" TEXT,
    "dni" TEXT,
    "birthDate" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Student_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Student" ("active", "adminId", "birthDate", "createdAt", "dni", "evaluationDate", "firstName", "graduacion", "graduacionDelivered", "graduacionDeliveredAt", "id", "lastName", "photoUrl", "updatedAt") SELECT "active", "adminId", "birthDate", "createdAt", "dni", "evaluationDate", "firstName", "graduacion", "graduacionDelivered", "graduacionDeliveredAt", "id", "lastName", "photoUrl", "updatedAt" FROM "Student";
DROP TABLE "Student";
ALTER TABLE "new_Student" RENAME TO "Student";
CREATE INDEX "Student_lastName_firstName_idx" ON "Student"("lastName", "firstName");
CREATE INDEX "Student_adminId_idx" ON "Student"("adminId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "StudentFormacion_studentId_idx" ON "StudentFormacion"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentFormacion_studentId_formacion_key" ON "StudentFormacion"("studentId", "formacion");
