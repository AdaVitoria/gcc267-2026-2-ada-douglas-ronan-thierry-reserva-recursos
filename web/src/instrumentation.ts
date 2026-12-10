let publicadorIniciado = false;
let recuperadorSagaIniciado = false;

const INTERVALO_RECUPERACAO_MS = 10_000;

/**
 * Retoma periodicamente as SAGAs que ficaram pela metade: conclui as
 * interrompidas e refaz compensações que falharam (por exemplo, enquanto
 * o Catálogo estava fora do ar).
 */
async function executarRecuperadorSaga(
  recuperarSagasPendentes: () => Promise<void>,
  registrarErro: (mensagem: string, erro: unknown) => void
): Promise<void> {
  while (true) {
    try {
      await recuperarSagasPendentes();
    } catch (erro) {
      registrarErro("SAGA: erro durante a recuperação automática", erro);
    }

    await new Promise<void>((resolve) => {
      setTimeout(resolve, INTERVALO_RECUPERACAO_MS);
    });
  }
}

export async function register(): Promise<void> {
  // Os imports ficam dentro desta verificação para que o bundler não
  // tente incluir módulos do Node.js no runtime Edge.
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  if (
    !recuperadorSagaIniciado &&
    process.env.SAGA_RECOVERY_ENABLED === "true"
  ) {
    const { recuperarSagasPendentes } = await import(
      "./modules/reserva/saga.orchestrator"
    );
    const { log } = await import("./infra/log");

    recuperadorSagaIniciado = true;
    log.info("SAGA: recuperador automático iniciado");

    void executarRecuperadorSaga(
      recuperarSagasPendentes,
      (mensagem, erro) => log.erro(mensagem, erro)
    ).catch((erro) => {
      recuperadorSagaIniciado = false;
      log.erro("SAGA: falha inesperada no recuperador", erro);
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
