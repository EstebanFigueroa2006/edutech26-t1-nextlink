-- Ejecutar después de 03_backend.sql. Compatible con bases ya instaladas.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.CK_Caso_TipoSeguimiento', N'C') IS NULL
BEGIN
    DECLARE @quitar nvarchar(max);
    SELECT @quitar = STRING_AGG(CONVERT(nvarchar(max), N'ALTER TABLE dbo.Caso DROP CONSTRAINT ' + QUOTENAME(name)), N';')
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.Caso') AND definition LIKE '%NOTA_BAJA%';
    IF @quitar IS NOT NULL EXEC sys.sp_executesql @quitar;
    ALTER TABLE dbo.Caso WITH CHECK ADD CONSTRAINT CK_Caso_TipoSeguimiento CHECK (
        (Tipo = 'NOTA_BAJA' AND AsignacionId IS NOT NULL AND NotaId IS NOT NULL AND TareaId IS NULL AND FechaFalta IS NULL AND FechaLimite IS NULL)
        OR (Tipo = 'SIN_ENTREGA' AND AsignacionId IS NOT NULL AND NotaId IS NULL AND TareaId IS NOT NULL AND FechaFalta IS NULL AND FechaLimite IS NOT NULL)
        OR (Tipo = 'FALTA' AND AsignacionId IS NULL AND NotaId IS NULL AND TareaId IS NULL AND FechaFalta = FechaOrigen AND FechaFalta IS NOT NULL AND FechaLimite IS NOT NULL)
        OR (Tipo = 'MANUAL' AND NotaId IS NULL AND TareaId IS NULL AND FechaFalta IS NULL AND FechaLimite IS NOT NULL)
    );
END;
COMMIT;
GO

CREATE OR ALTER PROCEDURE api.AbrirCasoWeb
    @Docente char(6), @Est char(7), @GrupoId int
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @MatriculaId int, @AsignacionId int, @CasoId bigint,
        @Hoy date = CONVERT(date, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SA Pacific Standard Time');
    BEGIN TRANSACTION;
    -- La matrícula serializa aperturas simultáneas del mismo estudiante en el grupo.
    SELECT @MatriculaId = MatriculaId FROM dbo.Matricula WITH (UPDLOCK, HOLDLOCK)
    WHERE GrupoId = @GrupoId AND EstudianteCodigo = @Est;

    IF EXISTS (SELECT 1 FROM dbo.Grupo WHERE GrupoId = @GrupoId AND DocenteAsistencia = @Docente)
        SET @AsignacionId = NULL;
    ELSE
    BEGIN
        SELECT @AsignacionId = MIN(AsignacionId) FROM dbo.Asignacion WHERE GrupoId = @GrupoId AND DocenteCodigo = @Docente;
        IF @AsignacionId IS NULL SET @MatriculaId = NULL;
    END;

    IF @MatriculaId IS NULL
        THROW 51001, N'El estudiante no pertenece a este grupo del docente.', 1;

    SELECT TOP (1) @CasoId = CasoId
    FROM dbo.CasoDocente
    WHERE MatriculaId = @MatriculaId AND DocenteCodigo = @Docente AND Estado = 'ABIERTO'
    ORDER BY CasoId DESC;

    IF @CasoId IS NULL
    BEGIN
        INSERT dbo.Caso (GrupoId, MatriculaId, AsignacionId, Tipo, FechaOrigen, FechaLimite)
        VALUES (@GrupoId, @MatriculaId, @AsignacionId, 'MANUAL', @Hoy, dbo.QuintoDiaHabil(@Hoy));
        SET @CasoId = SCOPE_IDENTITY();
        INSERT dbo.EventoCaso (CasoId, ActorDocente, Accion, EtapaId)
        VALUES (@CasoId, @Docente, 'ABIERTO', 1);
    END;

    COMMIT;
    SELECT CONVERT(varchar(20), @CasoId) AS CasoAbierto;
END;
GO

CREATE OR ALTER PROCEDURE api.EscalamientoWeb
    @Docente char(6), @CasoId bigint, @Est char(7),
    @RepresentanteUtc datetime2(3) = NULL, @Destino tinyint = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @Estado varchar(12), @CreadoUtc datetime2(3), @Actual tinyint, @Siguiente tinyint,
        @MensajeId bigint, @Token uniqueidentifier, @Tipo varchar(12),
        @MatriculaId int, @FechaIngreso date, @AvisoValido bit = 0, @DespachoPendiente bit = 0;
    BEGIN TRANSACTION;

    SELECT @Estado = c.Estado, @CreadoUtc = c.CreadoUtc, @Actual = c.EtapaId,
        @Tipo = c.Tipo, @MatriculaId = c.MatriculaId, @FechaIngreso = ma.FechaIngreso
    FROM dbo.Caso c WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.CasoDocente cd ON cd.CasoId = c.CasoId AND cd.DocenteCodigo = @Docente
    JOIN dbo.Matricula ma ON ma.MatriculaId = c.MatriculaId AND ma.EstudianteCodigo = @Est
    WHERE c.CasoId = @CasoId;

    -- Un aviso histórico puede iniciar el primer caso manual de esa matrícula.
    IF 1 = (
        SELECT COUNT(*) FROM dbo.CasoDocente cd
        JOIN dbo.Matricula ma ON ma.MatriculaId = cd.MatriculaId
        WHERE cd.DocenteCodigo = @Docente AND ma.EstudianteCodigo = @Est AND cd.Estado = 'ABIERTO'
    ) AND (@RepresentanteUtc >= @CreadoUtc OR (
        @Tipo = 'MANUAL' AND @RepresentanteUtc >= @FechaIngreso AND NOT EXISTS (
            SELECT 1 FROM dbo.CasoDocente cd WHERE cd.MatriculaId = @MatriculaId
                AND cd.DocenteCodigo = @Docente AND cd.CasoId < @CasoId
        )
    ))
        SET @AvisoValido = 1;
    IF EXISTS (SELECT 1 FROM dbo.Mensaje WHERE CasoId = @CasoId AND Tipo = 'ESCALAMIENTO'
        AND Estado IN ('PENDIENTE','APROBADO','DESPACHANDO'))
        SET @DespachoPendiente = 1;

    IF @Estado = 'ABIERTO' AND @Actual <> 5 AND @DespachoPendiente = 0
    BEGIN
        IF @Actual = 3 AND EXISTS (
            SELECT 1 FROM dbo.Mensaje m
            JOIN dbo.EventoCaso e ON e.MensajeId = m.MensajeId AND e.Accion = 'ESCALAMIENTO_WEB'
            WHERE m.CasoId = @CasoId AND m.Tipo = 'ESCALAMIENTO' AND m.EtapaDestino = 3 AND m.Estado = 'ENVIADO'
        )
            SET @Siguiente = 5;
        ELSE IF @AvisoValido = 1
            SET @Siguiente = 3;
    END;

    IF @Destino IS NOT NULL AND @Destino = @Siguiente
    BEGIN
        SET @Token = NEWID();
        INSERT dbo.Mensaje (CasoId, SolicitudId, Tipo, EtapaDestino, Canal, Variante, Estado,
            AprobadoPor, AprobadoUtc, EnvioToken)
        VALUES (@CasoId, NEWID(), 'ESCALAMIENTO', @Destino, 'CORREO', 1, 'DESPACHANDO',
            @Docente, SYSUTCDATETIME(), @Token);
        SET @MensajeId = SCOPE_IDENTITY();
        INSERT dbo.EventoCaso (CasoId, MensajeId, ActorDocente, Accion, EtapaId)
        VALUES (@CasoId, @MensajeId, @Docente, 'ESCALAMIENTO_WEB', @Destino);
    END;

    COMMIT;
    SELECT @Siguiente AS Siguiente, CONVERT(varchar(20), @MensajeId) AS MensajeId,
        CONVERT(char(36), @Token) AS Token, p.Texto,
        @Estado AS EstadoCaso, @Actual AS EtapaActual, @DespachoPendiente AS DespachoPendiente
    FROM (VALUES (1)) salida(id)
    LEFT JOIN dbo.Plantilla p ON p.EtapaId = @Siguiente AND p.Tipo = 'ESCALAMIENTO' AND p.Variante = 1;
END;
GO

CREATE OR ALTER PROCEDURE api.FinalizarEscalamientoWeb
    @Docente char(6), @CasoId bigint, @MensajeId bigint, @Token uniqueidentifier, @Resultado varchar(10)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Resultado IS NULL OR @Resultado NOT IN ('ENVIADO','SIMULADO','FALLO')
        THROW 51003, N'Resultado de escalamiento no válido.', 1;

    DECLARE @EstadoCaso varchar(12), @Destino tinyint;
    BEGIN TRANSACTION;
    SELECT @EstadoCaso = c.Estado
    FROM dbo.Caso c WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.CasoDocente cd ON cd.CasoId = c.CasoId AND cd.DocenteCodigo = @Docente
    WHERE c.CasoId = @CasoId;
    SELECT @Destino = EtapaDestino FROM dbo.Mensaje
    WHERE CasoId = @CasoId AND MensajeId = @MensajeId AND EnvioToken = @Token
        AND AprobadoPor = @Docente AND Tipo = 'ESCALAMIENTO' AND Estado = 'DESPACHANDO';
    IF @EstadoCaso IS NULL OR @Destino IS NULL
        THROW 51003, N'No se pudo reconocer el despacho.', 1;

    UPDATE dbo.Mensaje
    SET Estado = CASE WHEN @Resultado = 'FALLO' THEN 'CANCELADO' ELSE @Resultado END,
        EnvioToken = CASE WHEN @Resultado = 'FALLO' THEN NULL ELSE @Token END,
        FechaDespachoUtc = CASE WHEN @Resultado <> 'FALLO' THEN SYSUTCDATETIME() END
    WHERE MensajeId = @MensajeId;
    IF @Resultado = 'ENVIADO' AND @EstadoCaso = 'ABIERTO'
        UPDATE dbo.Caso SET EtapaId = @Destino WHERE CasoId = @CasoId;
    INSERT dbo.EventoCaso (CasoId, MensajeId, ActorDocente, Accion, EtapaId)
    VALUES (@CasoId, @MensajeId, @Docente, @Resultado, @Destino);
    COMMIT;
    SELECT @Resultado AS Resultado;
END;
GO
GRANT EXECUTE ON OBJECT::api.AbrirCasoWeb TO rol_backend_nextlink;
GRANT EXECUTE ON OBJECT::api.EscalamientoWeb TO rol_backend_nextlink;
GRANT EXECUTE ON OBJECT::api.FinalizarEscalamientoWeb TO rol_backend_nextlink;
GO
