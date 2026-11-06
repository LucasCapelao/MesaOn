import bcrypt from 'bcryptjs';

const CUSTO_BCRYPT = 10;

export const gerarHashSenha = (senha: string) => bcrypt.hash(senha, CUSTO_BCRYPT);
export const compararSenha = (senha: string, hash: string) => bcrypt.compare(senha, hash);

// Hash de uma senha aleatória, usado quando o e-mail não existe para que o tempo de
// resposta do login seja parecido nos dois casos (evita descobrir e-mails cadastrados).
let hashFicticio: Promise<string> | undefined;
export const obterHashFicticio = () => (hashFicticio ??= gerarHashSenha(crypto.randomUUID()));
