let publicadorIniciado = false;
let recuperadorSagaIniciado = false;

async function iniciarRecuperadorSaga(): Promise<void> {
  const { recuperarSagasPendentes } = await import(
    "./modules/reserva/saga.orchestrator"
  );

  console.log("[SAGA] Recuperador automático iniciado.");

  while (true) {
    try {
      await recuperarSagasPendentes();
    } catch (erro) {
      console.error(
        "[SAGA] Erro durante a recuperação automática:",
        erro
      );
    }

    await new Promise<void>((resolve) => {
      setTimeout(resolve, 10000);
    });
  }
}

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  if (
    !recuperadorSagaIniciado &&
    process.env.SAGA_RECOVERY_ENABLED === "true"
  ) {
    recuperadorSagaIniciado = true;

    void iniciarRecuperadorSaga().catch((erro) => {
      recuperadorSagaIniciado = false;

      console.error(
        "[SAGA] Falha inesperada no recuperador:",
        erro
      );
    });
  }

  if (
    !publicadorIniciado &&
    process.env.RABBITMQ_URL
  ) {
    const { iniciarPublicadorOutbox } = await import(
      "./infra/outbox.publisher"
    );

    publicadorIniciado = true;

    void iniciarPublicadorOutbox().catch((erro) => {
      publicadorIniciado = false;

      console.error(
        "[Outbox] Falha inesperada no publicador:",
        erro
      );
    });
  }
}