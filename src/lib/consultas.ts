// Consultas gratuitas feitas pelo navegador do cliente (sem chave, sem custo).
// CEP: ViaCEP, com BrasilAPI de reserva. CNPJ: BrasilAPI, com CNPJá (acesso público) de reserva.
// Se tudo falhar, o formulário continua funcionando e a pessoa digita à mão.

export type Endereco = { cep: string; logradouro: string; bairro: string; cidade: string; uf: string };
export type Empresa = { cnpj: string; razaoSocial: string; nomeFantasia: string; situacao: string; ativa: boolean; telefone: string; endereco: (Endereco & { numero: string; complemento: string }) | null };

const so = (s: string) => s.replace(/\D/g, "");

async function json(url: string, ms = 6000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/json" } });
    if (!r.ok) return { status: r.status, dados: null };
    return { status: r.status, dados: await r.json() };
  } catch {
    return { status: 0, dados: null };
  } finally {
    clearTimeout(t);
  }
}

/** null = CEP não existe; undefined = serviços fora do ar. */
export async function buscarCep(valor: string): Promise<Endereco | null | undefined> {
  const cep = so(valor);
  if (cep.length !== 8) return null;
  const v = await json(`https://viacep.com.br/ws/${cep}/json/`);
  if (v.dados && !v.dados.erro) {
    return { cep, logradouro: v.dados.logradouro ?? "", bairro: v.dados.bairro ?? "", cidade: v.dados.localidade ?? "", uf: v.dados.uf ?? "" };
  }
  if (v.dados?.erro) return null;
  const b = await json(`https://brasilapi.com.br/api/cep/v2/${cep}`);
  if (b.dados) return { cep, logradouro: b.dados.street ?? "", bairro: b.dados.neighborhood ?? "", cidade: b.dados.city ?? "", uf: b.dados.state ?? "" };
  return b.status === 404 ? null : undefined;
}

/** null = CNPJ não encontrado; undefined = serviços fora do ar. */
export async function buscarCnpj(valor: string): Promise<Empresa | null | undefined> {
  const cnpj = so(valor);
  if (cnpj.length !== 14) return null;
  const b = await json(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`);
  if (b.dados?.razao_social) {
    const d = b.dados;
    const situacao = String(d.descricao_situacao_cadastral ?? "");
    return {
      cnpj, razaoSocial: d.razao_social, nomeFantasia: d.nome_fantasia ?? "", situacao, ativa: situacao.toUpperCase() === "ATIVA",
      telefone: so(String(d.ddd_telefone_1 ?? "")),
      endereco: d.cep ? {
        cep: so(String(d.cep)), logradouro: [d.descricao_tipo_de_logradouro, d.logradouro].filter(Boolean).join(" "),
        numero: d.numero ?? "", complemento: d.complemento ?? "", bairro: d.bairro ?? "", cidade: d.municipio ?? "", uf: d.uf ?? "",
      } : null,
    };
  }
  if (b.status === 404 || b.status === 400) return null;
  const c = await json(`https://api.cnpja.com/v2/establishments/${cnpj}`);
  if (c.dados?.company?.legalName) {
    const d = c.dados;
    const situacao = String(d.status?.label ?? d.status?.text ?? "");
    return {
      cnpj, razaoSocial: d.company.legalName, nomeFantasia: d.tradeName ?? "", situacao, ativa: d.status?.code === "ACTIVE" || situacao.toLowerCase() === "ativa",
      telefone: d.phones?.[0] ? so(String(d.phones[0].number ?? "")).replace(/^55(?=\d{10,11}$)/, "") : "",
      endereco: d.address ? {
        cep: so(String(d.address.postalCode ?? "")), logradouro: d.address.street ?? "", numero: d.address.number ?? "",
        complemento: d.address.details ?? "", bairro: d.address.district ?? "", cidade: d.address.city ?? "", uf: d.address.state ?? "",
      } : null,
    };
  }
  return c.status === 404 ? null : undefined;
}

/** Preenche campos (por name) de um formulário sem controle de estado, sem apagar o que a pessoa já digitou. */
export function preencher(form: HTMLFormElement | null, valores: Record<string, string>, sobrescrever = false) {
  if (!form) return;
  for (const [nome, valor] of Object.entries(valores)) {
    const el = form.elements.namedItem(nome) as HTMLInputElement | null;
    if (el && valor && (sobrescrever || !el.value.trim())) el.value = valor;
  }
}
