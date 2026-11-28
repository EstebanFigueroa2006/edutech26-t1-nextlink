-- 06_justificante_medico.sql
-- Regla del colegio (ficha KB-R2, src/reglas.mjs):
--   * Tarea entregada tarde CON justificante médico: se califica sobre 10.
--   * Tarea entregada tarde SIN justificante (olvido u otro motivo): se califica sobre 7.
--   * En los dos casos hay 5 días hábiles desde la fecha de vencimiento. Después no se califica.
-- Ejecutar después de 03_backend.sql (y de 05_escalamiento_web.sql si se usa). Se puede correr más de una vez.
-- Solo se guarda que hubo justificante médico ('MEDICO'), nunca el diagnóstico.
SET XACT_ABORT ON;
GO

-- 1) Nuevo motivo de atraso: MEDICO.
BEGIN TRANSACTION;
DECLARE @quitar nvarchar(max);
SELECT @quitar = STRING_AGG(CONVERT(nvarchar(max), N'ALTER TABLE dbo.Entrega DROP CONSTRAINT ' + QUOTENAME(name)), N';')
FROM sys.check_constraints
WHERE parent_object_id = OBJECT_ID(N'dbo.Entrega') AND definition LIKE '%OLVIDO%' AND name <> N'CK_Entrega_MotivoAtraso';
IF @quitar IS NOT NULL EXEC sys.sp_executesql @quitar;
IF OBJECT_ID(N'dbo.CK_Entrega_MotivoAtraso', N'C') IS NULL
    ALTER TABLE dbo.Entrega WITH CHECK ADD CONSTRAINT CK_Entrega_MotivoAtraso
        CHECK (MotivoAtraso IN ('OLVIDO','OTRO','MEDICO'));
COMMIT;
GO

-- 2) Nota aplicada: tope 7 en toda entrega tardía sin justificante médico.
--    (Antes el tope era solo para 'OLVIDO'.)
IF NOT EXISTS (
    SELECT 1 FROM sys.computed_columns
    WHERE object_id = OBJECT_ID(N'dbo.Entrega') AND name = N'NotaAplicada' AND definition LIKE '%MEDICO%')
BEGIN
    BEGIN TRANSACTION;
    ALTER TABLE dbo.Entrega DROP COLUMN NotaAplicada;
    ALTER TABLE dbo.Entrega ADD NotaAplicada AS CONVERT(decimal(4,2), CASE
        WHEN MotivoAtraso IS NOT NULL AND MotivoAtraso <> 'MEDICO' AND NotaOriginal > 7 THEN 7
        ELSE NotaOriginal END) PERSISTED;
    COMMIT;
END;
GO

-- 3) RegistrarEntrega: el plazo de 5 días hábiles vale con y sin justificante.
--    Fuera de ese plazo se registra la entrega pero no se acepta nota.
CREATE OR ALTER PROCEDURE api.RegistrarEntrega
    @Docente char(6), @TareaId bigint, @MatriculaId int, @FechaEntrega date, @Hoy date,
    @MotivoAtraso varchar(12) = NULL, @NotaOriginal decimal(4,2) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET ARITHABORT ON;
    DECLARE @Asignacion int, @Grupo int, @Vence date, @Limite date, @CasoId bigint;
    IF @Hoy IS NULL OR @FechaEntrega IS NULL OR @FechaEntrega > @Hoy
        THROW 51000, N'Fecha de entrega inválida.', 1;

    BEGIN TRANSACTION;
    SELECT @Asignacion = t.AsignacionId, @Grupo = t.GrupoId, @Vence = t.FechaVencimiento
    FROM dbo.Tarea t WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.Asignacion a ON a.AsignacionId = t.AsignacionId
    WHERE t.TareaId = @TareaId AND a.DocenteCodigo = @Docente;
    IF @Grupo IS NULL THROW 51001, N'Tarea fuera de la asignación del docente.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.Matricula
        WHERE MatriculaId = @MatriculaId AND GrupoId = @Grupo AND FechaIngreso <= @Vence AND FechaIngreso <= @FechaEntrega)
        THROW 51002, N'Matrícula inválida para la tarea.', 1;
    IF (@FechaEntrega <= @Vence AND @MotivoAtraso IS NOT NULL)
        OR (@FechaEntrega > @Vence AND @MotivoAtraso IS NULL)
        THROW 51002, N'El motivo de atraso se registra únicamente en entregas tardías.', 1;
    IF @FechaEntrega > dbo.QuintoDiaHabil(@Vence) AND @NotaOriginal IS NOT NULL
        THROW 51003, N'La entrega llegó después de los 5 días hábiles: no se califica, con o sin justificante médico.', 1;

    IF EXISTS (SELECT 1 FROM dbo.Entrega WHERE TareaId = @TareaId AND MatriculaId = @MatriculaId)
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.Entrega WHERE TareaId = @TareaId AND MatriculaId = @MatriculaId
            AND FechaEntrega = @FechaEntrega AND ISNULL(MotivoAtraso,'') = ISNULL(@MotivoAtraso,''))
            THROW 51002, N'La fecha y el motivo de entrega registrados requieren revisión administrativa.', 1;

        UPDATE dbo.Entrega SET NotaOriginal = COALESCE(@NotaOriginal, NotaOriginal)
        WHERE TareaId = @TareaId AND MatriculaId = @MatriculaId;
    END
    ELSE
        INSERT dbo.Entrega (TareaId, MatriculaId, AsignacionId, GrupoId, FechaEntrega, MotivoAtraso, NotaOriginal)
        VALUES (@TareaId, @MatriculaId, @Asignacion, @Grupo, @FechaEntrega, @MotivoAtraso, @NotaOriginal);

    SELECT @CasoId = CasoId, @Limite = FechaLimite FROM dbo.Caso WITH (UPDLOCK, HOLDLOCK)
    WHERE TareaId = @TareaId AND MatriculaId = @MatriculaId;
    IF @CasoId IS NOT NULL AND @FechaEntrega <= @Limite
        EXEC dbo.CerrarCaso @CasoId, @Docente, N'Entrega registrada dentro del plazo de recuperación.';
    COMMIT;
    SELECT TareaId, MatriculaId, FechaEntrega, MotivoAtraso, NotaOriginal, NotaAplicada,
        CONVERT(decimal(4,2), CASE WHEN MotivoAtraso IS NOT NULL AND MotivoAtraso <> 'MEDICO' THEN 7 ELSE 10 END) AS NotaMaxima
    FROM dbo.Entrega WHERE TareaId = @TareaId AND MatriculaId = @MatriculaId;
END;
GO
