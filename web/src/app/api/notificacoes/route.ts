import { NextResponse } from "next/server";
import { listarNotificacoes, marcarComoLida } from "../../../modules/notificacao/notificacao.repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await listarNotificacoes());
  } catch (erro) {
    console.error(erro);
    return NextResponse.json({ erro: "Não foi possível listar notificações." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const corpo = await request.json().catch(() => null);
  if (!corpo || !Number.isInteger(corpo.id) || corpo.id <= 0 || corpo.id > 2147483647) {
    return NextResponse.json({ erro: "ID inválido." }, { status: 400 });
  }
  try {
    if (!(await marcarComoLida(corpo.id))) {
      return NextResponse.json({ erro: "Notificação não encontrada." }, { status: 404 });
    }
    return NextResponse.json({ sucesso: true });
  } catch (erro) {
    console.error(erro);
    return NextResponse.json({ erro: "Não foi possível atualizar a notificação." }, { status: 500 });
  }
}
