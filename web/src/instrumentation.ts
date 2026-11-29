let publicadorIniciado = false;

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  if (publicadorIniciado) {
    return;
  }

  if (!process.env.RABBITMQ_URL) {
    return;
  }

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
