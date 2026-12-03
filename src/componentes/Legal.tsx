export type PaginaLegal = "privacidade" | "termos";

const AUTOR = "Daniel Santos Ciriaco";
const CONTATO = "https://github.com/Daizen-Creator";
const ATUALIZADO = "2 de dezembro de 2026";

export function Legal({ pagina }: { pagina: PaginaLegal }) {
  return (
    <article className="legal">
      <a className="botao-fantasma legal-voltar" href="#">← Voltar ao simulador</a>
      {pagina === "privacidade" ? <Privacidade /> : <Termos />}
      <p className="dica">Última atualização: {ATUALIZADO}.</p>
    </article>
  );
}

function Privacidade() {
  return (
    <>
      <h1>Política de Privacidade</h1>
      <p className="legal-resumo">
        <strong>Resumo:</strong> seu currículo é analisado no seu próprio navegador e não é enviado nem guardado por nós.
        Só o link da vaga vai para o servidor, e só quando você pede para buscá-la.
      </p>

      <h2>1. Quem é o responsável</h2>
      <p>
        O Currículo x Vaga é um projeto pessoal e de código aberto mantido por {AUTOR}. Contato:{" "}
        <a href={CONTATO} target="_blank" rel="noopener noreferrer">{CONTATO.replace("https://", "")}</a>.
      </p>

      <h2>2. Seu currículo</h2>
      <p>
        O arquivo PDF ou o texto que você cola é lido e analisado <strong>dentro do seu navegador</strong>. Ele não é enviado
        para nenhum servidor, não é salvo e some quando você fecha ou recarrega a página. Não temos acesso a ele.
      </p>

      <h2>3. Link da vaga</h2>
      <p>
        Quando você clica em "Buscar vaga", o link que você digitou é enviado ao nosso servidor, que acessa a página da vaga e
        devolve o texto para você. Não guardamos o link nem o conteúdo da vaga depois de responder.
      </p>

      <h2>4. Dados técnicos de acesso</h2>
      <p>
        Como qualquer site, a empresa de hospedagem (por exemplo, a Vercel) pode registrar dados técnicos de acesso, como
        endereço IP, navegador e horário, para segurança e funcionamento. Esses registros seguem a política da hospedagem.
        Não usamos cookies, ferramentas de análise ou anúncios.
      </p>

      <h2>5. Base legal (LGPD)</h2>
      <p>
        O pouco que é tratado no servidor (o link da vaga e os dados técnicos de acesso) é tratado para prestar o serviço que
        você pediu e para manter o site seguro, com base no legítimo interesse e na execução do serviço, conforme a Lei
        13.709/2018 (LGPD).
      </p>

      <h2>6. Seus direitos</h2>
      <p>
        Você pode pedir informações sobre o tratamento dos seus dados, correção ou exclusão, entre outros direitos do art. 18 da
        LGPD, pelo contato acima. Como não guardamos seu currículo, não há currículo para apagar.
      </p>

      <h2>7. Mudanças</h2>
      <p>Esta política pode mudar. A data da última versão fica no fim da página.</p>
    </>
  );
}

function Termos() {
  return (
    <>
      <h1>Termos de Uso</h1>
      <p className="legal-resumo">
        <strong>Resumo:</strong> é uma ferramenta gratuita e educativa. Ela simula um ATS com regras próprias e não garante
        nenhum resultado em processo seletivo. Use as sugestões com bom senso e nunca invente experiência.
      </p>

      <h2>1. O que é o serviço</h2>
      <p>
        O Currículo x Vaga compara um currículo com a descrição de uma vaga e simula, com regras abertas no código, como um
        sistema de triagem automática (ATS) poderia ler e classificar esse currículo.
      </p>

      <h2>2. É uma simulação</h2>
      <p>
        Cada empresa configura o próprio sistema de um jeito. Os resultados, notas e sugestões são estimativas educativas, não
        a reprodução de nenhum sistema real, e <strong>não garantem aprovação, entrevista ou contratação</strong>. A decisão de
        usar ou não as sugestões é sua.
      </p>

      <h2>3. Sem vínculo com empresas</h2>
      <p>
        O serviço não tem vínculo, parceria ou endosso de nenhuma empresa de recrutamento, plataforma de vagas ou fornecedor de
        ATS. Nomes como Gupy, LinkedIn, Indeed e Vagas.com são marcas de seus donos e aparecem só para indicar compatibilidade.
      </p>

      <h2>4. Conteúdo de terceiros</h2>
      <p>
        O texto das vagas pertence aos sites e empresas que as publicaram. A busca pelo link só traz para você uma página pública
        que você mesmo indicou, para uso pessoal. Você é responsável por respeitar as regras do site da vaga.
      </p>

      <h2>5. Uso permitido</h2>
      <p>
        Não use o serviço para atividades ilegais, para acessar sistemas sem autorização, para sobrecarregar o servidor com
        pedidos automáticos ou para tentar burlar as proteções da busca de vagas.
      </p>

      <h2>6. Sem garantias</h2>
      <p>
        O serviço é oferecido "no estado em que se encontra", de graça, podendo ter erros, ficar fora do ar ou mudar sem aviso.
        Na máxima extensão permitida pela lei, o responsável não responde por danos decorrentes do uso ou da impossibilidade de
        uso, incluindo decisões tomadas com base nos resultados.
      </p>

      <h2>7. Código aberto</h2>
      <p>O código-fonte é distribuído sob a licença MIT, que tem suas próprias condições.</p>

      <h2>8. Lei aplicável</h2>
      <p>
        Estes termos seguem as leis do Brasil, inclusive o Código de Defesa do Consumidor e a LGPD quando aplicáveis.
      </p>

      <h2>9. Mudanças</h2>
      <p>Estes termos podem mudar. Ao continuar usando o site, você concorda com a versão mais recente.</p>
    </>
  );
}
