-- Pruebas de NextLink en Azure SQL (DOC-01). Todo lo que escribe se deshace con ROLLBACK: se puede correr en la base real.
-- Uso: sqlcmd -S <servidor> -d NextLinkSeguimiento --authentication-method ActiveDirectoryDefault -W -i sqlserver/pruebas_rollback.sql
SET NOCOUNT ON;
PRINT '== T1 Panel, notas y tareas de DOC-01';
DECLARE @t TABLE (x int);
DECLARE @asig int = (SELECT MIN(AsignacionId) FROM dbo.Asignacion WHERE DocenteCodigo = 'DOC-01');
SELECT (SELECT COUNT(*) FROM dbo.Asignacion WHERE DocenteCodigo='DOC-01') AS asignaciones,
       (SELECT COUNT(*) FROM dbo.Caso c JOIN dbo.Matricula m ON m.MatriculaId=c.MatriculaId JOIN dbo.Asignacion a ON a.GrupoId=c.GrupoId AND a.DocenteCodigo='DOC-01' WHERE c.Estado='ABIERTO') AS casos_abiertos,
       (SELECT COUNT(*) FROM dbo.Tarea WHERE AsignacionId=@asig) AS tareas;
EXEC api.NotasDocente @Docente='DOC-01', @AsignacionId=@asig, @Quimestre=1, @Parcial=1;
GO
-- Datos para entregas tardías: una tarea de DOC-01 y una matrícula de su grupo sin entrega.
CREATE TABLE #d (TareaId bigint, MatriculaId int, Vence date, Limite date);
INSERT #d SELECT TOP 1 t.TareaId, m.MatriculaId, t.FechaVencimiento, dbo.QuintoDiaHabil(t.FechaVencimiento)
FROM dbo.Tarea t JOIN dbo.Asignacion a ON a.AsignacionId=t.AsignacionId AND a.DocenteCodigo='DOC-01'
JOIN dbo.Matricula m ON m.GrupoId=t.GrupoId AND m.FechaIngreso<=t.FechaVencimiento
WHERE NOT EXISTS (SELECT 1 FROM dbo.Entrega e WHERE e.TareaId=t.TareaId AND e.MatriculaId=m.MatriculaId)
ORDER BY t.FechaVencimiento DESC;
SELECT * FROM #d;
GO
PRINT '== T2 Entrega tardia con justificante MEDICO dentro del plazo: debe quedar 9.50 sobre 10';
DECLARE @T bigint, @M int, @V date, @L date; SELECT @T=TareaId, @M=MatriculaId, @V=Vence, @L=Limite FROM #d;
DECLARE @F date = DATEADD(day, 1, @V);
BEGIN TRAN;
EXEC api.RegistrarEntrega @Docente='DOC-01', @TareaId=@T, @MatriculaId=@M, @FechaEntrega=@F, @Hoy=@L, @MotivoAtraso='MEDICO', @NotaOriginal=9.5;
ROLLBACK;
GO
PRINT '== T3 Entrega tardia sin justificante (OTRO) dentro del plazo: debe quedar 7.00';
DECLARE @T bigint, @M int, @V date, @L date; SELECT @T=TareaId, @M=MatriculaId, @V=Vence, @L=Limite FROM #d;
DECLARE @F date = DATEADD(day, 1, @V);
BEGIN TRAN;
EXEC api.RegistrarEntrega @Docente='DOC-01', @TareaId=@T, @MatriculaId=@M, @FechaEntrega=@F, @Hoy=@L, @MotivoAtraso='OTRO', @NotaOriginal=9.5;
ROLLBACK;
GO
PRINT '== T4 Entrega tardia por OLVIDO dentro del plazo: debe quedar 7.00';
DECLARE @T bigint, @M int, @V date, @L date; SELECT @T=TareaId, @M=MatriculaId, @V=Vence, @L=Limite FROM #d;
BEGIN TRAN;
EXEC api.RegistrarEntrega @Docente='DOC-01', @TareaId=@T, @MatriculaId=@M, @FechaEntrega=@L, @Hoy=@L, @MotivoAtraso='OLVIDO', @NotaOriginal=8;
ROLLBACK;
GO
PRINT '== T5 Con justificante MEDICO fuera de los 5 dias habiles: debe dar error 51003';
DECLARE @T bigint, @M int, @V date, @L date; SELECT @T=TareaId, @M=MatriculaId, @V=Vence, @L=Limite FROM #d;
DECLARE @F date = DATEADD(day, 3, @L);
BEGIN TRY
  BEGIN TRAN;
  EXEC api.RegistrarEntrega @Docente='DOC-01', @TareaId=@T, @MatriculaId=@M, @FechaEntrega=@F, @Hoy=@F, @MotivoAtraso='MEDICO', @NotaOriginal=9;
  ROLLBACK; PRINT 'FALLO: se acepto la nota';
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK;
  PRINT CONCAT('OK error ', ERROR_NUMBER(), ': ', ERROR_MESSAGE());
END CATCH;
GO
PRINT '== T6 Entrega a tiempo sin motivo: nota completa';
DECLARE @T bigint, @M int, @V date; SELECT @T=TareaId, @M=MatriculaId, @V=Vence FROM #d;
BEGIN TRAN;
EXEC api.RegistrarEntrega @Docente='DOC-01', @TareaId=@T, @MatriculaId=@M, @FechaEntrega=@V, @Hoy=@V, @NotaOriginal=9.5;
ROLLBACK;
GO
PRINT '== T7 Abrir caso manual y consultar su escalamiento (companero)';
DECLARE @G int, @E char(7);
SELECT TOP 1 @G=m.GrupoId, @E=m.EstudianteCodigo FROM dbo.Matricula m JOIN dbo.Asignacion a ON a.GrupoId=m.GrupoId AND a.DocenteCodigo='DOC-01'
WHERE NOT EXISTS (SELECT 1 FROM dbo.Caso c WHERE c.MatriculaId=m.MatriculaId AND c.Estado='ABIERTO') ORDER BY m.EstudianteCodigo;
SELECT @G AS grupo, @E AS est;
CREATE TABLE #c (CasoAbierto varchar(20));
BEGIN TRY
  BEGIN TRAN;
  INSERT #c EXEC api.AbrirCasoWeb @Docente='DOC-01', @Est=@E, @GrupoId=@G;
  DECLARE @Caso bigint = (SELECT CONVERT(bigint, CasoAbierto) FROM #c);
  SELECT @Caso AS caso_abierto, c.Tipo, c.Estado, c.EtapaId, c.FechaLimite FROM dbo.Caso c WHERE c.CasoId=@Caso;
  EXEC api.EscalamientoWeb @Docente='DOC-01', @CasoId=@Caso, @Est=@E;
  ROLLBACK;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK;
  PRINT CONCAT('ERROR ', ERROR_NUMBER(), ': ', ERROR_MESSAGE());
END CATCH;
GO
PRINT '== T8 Nada quedo escrito';
SELECT (SELECT COUNT(*) FROM dbo.Entrega) AS entregas_total, (SELECT COUNT(*) FROM dbo.Caso WHERE Tipo='MANUAL') AS casos_manuales;
GO
