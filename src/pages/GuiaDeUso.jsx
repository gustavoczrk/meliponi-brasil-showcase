import { Building2, QrCode, ScanLine, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import PageHeader from '../components/ui/PageHeader';

const FLUXO_GERAL = [
  'A administração cadastra empresas parceiras e organizações cliente, com seus respectivos acessos.',
  'A administração cadastra colmeias no contexto proprietário configurado e organiza a equipe. Os produtores registram os manejos.',
  'A administração acompanha os vínculos comerciais em Adoções e a localização física em Propriedades e alocações.',
  'Empresa e administração consultam os registros. A organização cliente consulta suas adoções e o histórico disponível; o QR abre o rastreio público sem login.',
];

const PAPEL_GUIAS = {
  admin: {
    title: 'Administrador',
    icon: Users,
    topics: [
      {
        title: 'Colmeias e equipe',
        steps: [
          'Abra Colmeias e equipe e selecione o Contexto proprietário. Se nenhum contexto aparecer, a referência operacional legítima precisa ser estabelecida pela administração; nenhuma conta é escolhida automaticamente.',
          'Informe o identificador e o Tipo da caixa e use Cadastrar colmeia. Após a confirmação, o QR Code abre na mesma sessão. Use Abrir QR para reabrir ou imprimir a etiqueta; Ver detalhes mantém a consulta e os históricos. Em colmeias antigas, informe o tipo conhecido e use Salvar tipo da caixa; não preencha por suposição.',
          'Se o envio não for confirmado, use Confirmar mesma tentativa: o ID e identificador são preservados para evitar duplicidade. Confira o aviso antes de repetir a operação.',
          'Em Equipe de campo, selecione um Produtor sem equipe e use Vincular produtor. Para novo acesso, abra Criar acesso de novo produtor; a sessão admin é mantida. Se apenas o acesso for criado, use Retomar vínculo sem cadastrar novamente, ou procure o ID na lista após recarregar.',
          'Para retirar alguém, use Desvincular e confirme. Os manejos anteriores permanecem. Atualize os dados se a equipe tiver mudado. Filhas confirmadas por divisão aparecem no mesmo proprietário, com referência permanente à mãe; a administração define adoção e instalação, que não são copiadas.',
          'A rotina administrativa exige uma conta com perfil admin. A conta convertida para empresa permanece como proprietária operacional. O último contexto escolhido é lembrado por conta e revalidado após recarregar; se não estiver disponível, selecione outro contexto autorizado.',
        ],
      },
      {
        title: 'Empresas parceiras e colmeias',
        steps: [
          'Em Empresas parceiras, use Nova Empresa para cadastrar a empresa responsável pela operação.',
          'Na empresa desejada, abra Ver colmeias. Use Ver Detalhes para consultar os manejos, o mapa, o QR Code e a página pública. A lista administrativa de colmeias é somente leitura.',
          'Na Timeline de Manejos, confira data/hora, saúde, alimento, postura e divisão no resumo de cada registro. O mais recente inicia aberto; toque no resumo para abrir ou recolher os atos de manejo, observações e localização. As cores indicam gravidade e acompanham os rótulos. Exportar CSV mantém os registros carregados, não o histórico integral.',
          'Use Dashboard Geral para acompanhar os indicadores, o mapa operacional e as empresas cadastradas.',
        ],
      },
      {
        title: 'Organizações cliente e acessos',
        steps: [
          'Em Organizações cliente, use Nova organização para cadastrar quem recebe as adoções. Uma organização cliente é diferente da empresa que cuida das colmeias.',
          'Abra Gerenciar usuários na organização. Informe o e-mail e use Convidar ou preparar; confira a mensagem para saber o resultado e o próximo passo.',
          'Em Associar usuário existente, selecione um usuário disponível e use Associar usuário. O cliente consulta sua organização e as adoções disponíveis, sem alterar registros.',
        ],
      },
      {
        title: 'Adoções: vínculo com a organização cliente',
        steps: [
          'Abra Adoções, selecione a colmeia e o Cliente destino. Use Iniciar agora para criar o vínculo ou Transferir agora para mudar o cliente de uma adoção vigente.',
          'Use os filtros de cliente e colmeia para consultar os períodos. Vigente, Encerrada e Futura indicam a situação de cada adoção; períodos futuros são somente leitura.',
          'Para finalizar uma adoção vigente, use Encerrar adoção e confira a confirmação. Clientes inativos não podem receber novas adoções. Se houver erro, leia o aviso e confira os dados antes de tentar novamente.',
        ],
      },
      {
        title: 'Propriedades e alocações: localização física',
        steps: [
          'Em Propriedades e alocações, cadastre o local com Nova propriedade. Use a busca e os filtros para encontrar a colmeia.',
          'Abra a linha da colmeia em Colmeias e alocações para ver a localização atual e o histórico. Selecione uma propriedade ativa de destino e use Iniciar alocação ou Transferir, conforme a situação.',
          'Confira a confirmação de transferência ou encerramento. Os períodos anteriores permanecem no histórico. Mudar a localização física não muda a organização cliente da adoção.',
        ],
      },
    ],
    links: [
      { label: 'Colmeias e equipe', path: '/admin/operacao' },
      { label: 'Empresas parceiras', path: '/admin/gestao' },
      { label: 'Organizações cliente', path: '/admin/clientes' },
      { label: 'Adoções', path: '/admin/adocoes' },
      { label: 'Propriedades e alocações', path: '/admin/propriedades' },
      { label: 'Dashboard Geral', path: '/admin' },
    ],
  },
  empresa: {
    title: 'Empresa',
    icon: Building2,
    topics: [
      {
        title: 'Cadastrar e acompanhar colmeias',
        steps: [
          'O cadastro inicial fica na administração em Colmeias e equipe. Na Gestão de Colmeias da empresa, consulte suas colmeias e mantenha o status conforme a situação.',
          'Abra Ver Detalhes para consultar os manejos e o mapa. Use Ver página pública para conferir o rastreio; quando houver registros, Exportar CSV baixa os dados exibidos.',
          'Na Timeline de Manejos, cada resumo mostra data/hora, saúde, alimento, postura e divisão. O mais recente inicia aberto; toque no resumo para abrir ou recolher os detalhes. O CSV permanece limitado aos registros carregados.',
          'Use Painel da Empresa para acompanhar os indicadores e os registros da sua operação.',
        ],
      },
      {
        title: 'Organizar a equipe de campo',
        steps: [
          'Em Equipe de Campo, use Novo Produtor e preencha nome, e-mail e senha inicial. A troca de senha é voluntária, pela opção Esqueci minha senha na tela de login. Combine a entrega do acesso com o responsável pelo trabalho em campo.',
          'Para retirar alguém da equipe, use a ação de remoção e confira a confirmação. O acesso à operação é revogado, mas os manejos já registrados permanecem no histórico.',
        ],
      },
    ],
    links: [
      { label: 'Gestão de Colmeias', path: '/empresa/colmeias' },
      { label: 'Equipe de Campo', path: '/empresa/equipe' },
      { label: 'Painel da Empresa', path: '/empresa/painel' },
    ],
  },
  produtor: {
    title: 'Produtor (campo)',
    icon: ScanLine,
    topics: [
      {
        title: 'Identificar a colmeia e registrar o manejo',
        steps: [
          'Antes de ir a campo, entre na plataforma com conexão e confira seu acesso. Sua conta precisa estar vinculada à empresa responsável.',
          'No Início do produtor, confira a situação dos envios e toque em Registrar manejo. Permita o uso da câmera e aponte para o QR Code. Aguarde a identificação da colmeia; se a leitura não puder continuar, siga o aviso da tela.',
          'Confira a colmeia identificada e preencha saúde, alimento, postura e observações. Permita a localização do aparelho para que ela possa ser registrada quando estiver disponível.',
          'Responda Divisão, Manejo de própolis, Manejo de mel, Forneceu alimento e Adicionou módulo. Informe as quantidades de própolis e mel em gramas quando houver manejo. Se forneceu alimento, selecione um ou mais: Xarope de açúcar, pólen e cera. O peso total é opcional, em kg; nível de alimento e fornecimento são informações diferentes.',
          'Se houve divisão, selecione Disco ou Módulo e informe o tipo da caixa da filha no nascimento. Cada operação confirmada gera uma única filha com identificação própria, no mesmo proprietário. Uma nova divisão futura pode gerar outra filha. O cadastro inicial permanece administrativo.',
          'Toque em Salvar Manejo e confira a mensagem de resultado. Use Registrar outro manejo para continuar ou Voltar ao início. O QR da filha é uma ação secundária, disponível somente após confirmação remota da divisão.',
          'Ao sair de um preenchimento não salvo, escolha permanecer para conservar os campos ou confirme o descarte quando seguro. Envio em andamento ou tentativa ainda incerta precisa ser resolvido antes de sair; a câmera é encerrada ao sair do scanner.',
        ],
      },
      {
        title: 'Se a conexão falhar',
        steps: [
          'A identificação da colmeia precisa ser validada antes de liberar o formulário. Não conte com a leitura de uma nova colmeia sem conexão.',
          'Se a tela confirmar que o manejo foi salvo no dispositivo, mantenha os dados do navegador e volte com conexão. Confira os avisos antes de considerar o registro enviado.',
          'No Início, abra Registros neste aparelho para separar Pendentes, Confirmados e Exigem ação. São apenas dados locais desta conta e deste navegador; recibos locais não são o histórico completo do servidor.',
          'Escolha a situação para ver seus cards. Expanda Identificadores completos para consultar ou copiar os UUIDs disponíveis. Recibos sem data ou avaliações não recebem informações inventadas. Na divisão confirmada, use Ver QR da filha; antes da confirmação remota não há QR.',
          'Divisão pendente no dispositivo ainda não confirma a filha. Aguarde Filha confirmada para abrir seu QR. A confirmação fica disponível neste navegador após recarregar. Se a resposta se perder, mantenha a mesma tentativa; não registre uma nova divisão para substituir a pendente.',
          'Se aparecer um aviso de registro que exige ação, peça orientação à empresa responsável. Não considere todo registro pendente como envio garantido.',
          'Enquanto a colmeia estiver inativa, nenhum novo manejo é aceito pela plataforma, mesmo que tenha sido registrado offline antes da inativação. O registro rejeitado continua no aparelho; preserve os dados do navegador e procure a empresa responsável. O histórico já enviado permanece disponível conforme seu acesso.',
        ],
      },
    ],
    links: [{ label: 'Início do produtor', path: '/produtor' }, { label: 'Registrar manejo', path: '/produtor/scanner' }, { label: 'Registros neste aparelho', path: '/produtor/registros' }],
  },
};

const LINK_CLASS = 'inline-flex min-h-11 max-w-full items-center rounded-lg border border-border/30 bg-surface px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const SECTION_CLASS = 'ui-surface scroll-mt-4 p-5 sm:p-8';

function NumberedSteps({ steps }) {
  return (
    <ol className="space-y-4">
      {steps.map((step, index) => (
        <li key={step} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3 text-sm leading-7 text-text">
          <span className="pt-0.5 text-xs font-semibold text-text-muted" aria-hidden="true">{index + 1}.</span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

function GuideSection({ title, icon, topics, links }) {
  const Icon = icon;
  return (
    <section id="guia-perfil" tabIndex={-1} className="ui-surface scroll-mt-4 p-5 sm:p-8" aria-labelledby="guia-perfil-title">
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <h2 id="guia-perfil-title" className="font-display text-lg font-semibold text-text">Seu perfil: {title}</h2>
      </div>
      <div className="mt-6 space-y-7">
        {topics.map((topic) => (
          <div key={topic.title} className="max-w-[68ch]">
            <h3 className="mb-3 font-semibold text-text">{topic.title}</h3>
            <NumberedSteps steps={topic.steps} />
          </div>
        ))}
      </div>
      <nav className="mt-7 flex flex-wrap gap-2" aria-label={`Atalhos para ${title}`}>
        {links.map((link) => <Link key={link.path} to={link.path} className={LINK_CLASS}>{link.label}</Link>)}
      </nav>
    </section>
  );
}

export default function GuiaDeUso() {
  const { role } = useAuth();
  const papelGuia = PAPEL_GUIAS[role];
  const canPrepareLabels = role === 'admin' || role === 'empresa';
  const qrPath = role === 'admin'
    ? 'Abra Empresas parceiras → Ver colmeias → Ver Detalhes da colmeia desejada.'
    : 'Abra Gestão de Colmeias e use Ver QR Code na colmeia desejada, ou abra Ver Detalhes.';

  return (
    <div className="guide-page operation-page mx-auto min-w-0 max-w-5xl [overflow-wrap:anywhere]">
      <PageHeader eyebrow="Apoio à operação" title="Guia de uso" description="Encontre os caminhos e as ações do seu perfil para cuidar das colmeias e acompanhar a operação.">
        {papelGuia && <div className="text-sm text-white/85"><p>Seu acesso</p><p className="mt-2 font-semibold text-brand-light">{papelGuia.title}</p></div>}
      </PageHeader>

      <nav className="my-5 flex flex-wrap gap-2" aria-label="Nesta página">
        <a href="#guia-versao" className={LINK_CLASS}>Versão e atualização</a>
        {papelGuia && <a href="#guia-perfil" className={LINK_CLASS}>Seu perfil</a>}
        <a href="#guia-fluxo" className={LINK_CLASS}>Fluxo da operação</a>
        <a href="#guia-qr" className={LINK_CLASS}>QR Code e etiquetas</a>
        <a href="#guia-suporte" className={LINK_CLASS}>Dicas e suporte</a>
      </nav>

      <div className="space-y-6">
        <section id="guia-versao" className={SECTION_CLASS} aria-labelledby="guia-versao-title">
          <h2 id="guia-versao-title" className="font-display text-lg font-semibold">Versão e atualização</h2>
          <p className="mt-3 text-sm text-text-muted">Confira a versão por aqui ou no menu. Atualizações disponíveis têm aviso próprio. Conclua formulários e envios e mantenha uma única aba/PWA antes de atualizar; não limpe os dados do navegador.</p>
          <AppVersionControls expanded />
        </section>
        {papelGuia && <GuideSection {...papelGuia} />}

        <section id="guia-fluxo" tabIndex={-1} className={SECTION_CLASS} aria-labelledby="guia-fluxo-title">
          <h2 id="guia-fluxo-title" className="mb-3 font-display text-lg font-semibold text-text">Como a operação se conecta</h2>
          <p className="mb-5 max-w-[68ch] text-sm leading-7 text-text-muted">Cada perfil tem uma função. Adoção é o vínculo comercial com a organização cliente; alocação é o local físico onde a colmeia está.</p>
          <div className="max-w-[68ch]"><NumberedSteps steps={FLUXO_GERAL} /></div>
        </section>

        <section id="guia-qr" tabIndex={-1} className={SECTION_CLASS} aria-labelledby="guia-qr-title">
          <div className="mb-4 flex items-center gap-3">
            <QrCode className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <h2 id="guia-qr-title" className="font-display text-lg font-semibold text-text">QR Code e etiquetas</h2>
          </div>
          <div className="max-w-[68ch]">
            {canPrepareLabels ? (
              <NumberedSteps steps={[
                qrPath,
                'Confira o identificador da colmeia. Use Ver página pública nos detalhes para conferir o rastreio que pode ser aberto sem login.',
                'Abra Ver QR Code e toque em Imprimir Etiqueta. Na prévia de impressão do navegador, confira tamanho, margens e legibilidade. Imprima uma etiqueta de teste antes de preparar o lote.',
                'Escaneie a etiqueta em outro aparelho e confirme que abre a página pública da colmeia correta. Mantenha o código nítido e com espaço livre ao redor ao fixá-lo na colmeia.',
              ]} />
            ) : (
              <p className="text-sm leading-7 text-text">As etiquetas são preparadas pela empresa responsável ou pela administração. No Módulo de Campo, use o QR para identificar a colmeia; pela câmera comum do aparelho, ele abre o rastreio público sem login.</p>
            )}
            <aside className="mt-6 border-l-4 border-brand-amber bg-surface-inset py-3 pr-3 pl-4" aria-labelledby="guia-endereco-title">
              <h3 id="guia-endereco-title" className="font-semibold text-text">Use o endereço público definitivo nas etiquetas</h3>
              <p className="mt-2 text-sm leading-7 text-text">O QR usa o endereço em que a plataforma foi aberta. Para imprimir as etiquetas finais, acesse a plataforma pelo endereço público definitivo informado pela equipe responsável. Não use endereços locais ou temporários de teste.</p>
              <p className="mt-2 text-sm leading-7 text-text">Se o endereço da plataforma mudar, confira as etiquetas já impressas e se será necessário gerá-las novamente. O rastreio público mostra as informações disponíveis para divulgação; não substitui a área de acesso da organização cliente.</p>
            </aside>
          </div>
        </section>

        <section id="guia-suporte" tabIndex={-1} className={SECTION_CLASS} aria-labelledby="guia-suporte-title">
          <h2 id="guia-suporte-title" className="mb-4 font-display text-lg font-semibold text-text">Dicas e suporte</h2>
          <ul className="max-w-[68ch] space-y-4 text-sm leading-7 text-text">
            <li><strong>Esqueci a senha:</strong> use a opção na tela de login e siga as orientações. Se o e-mail não chegar, confira a pasta de spam e peça ajuda à equipe responsável.</li>
            <li><strong>App no celular:</strong> se o navegador oferecer Instalar Aplicativo, você pode usar essa opção. A instalação não garante funcionamento de todas as tarefas sem conexão.</li>
            <li><strong>Uma ação não aparece ou há um erro:</strong> confira seu perfil, os dados e a mensagem da tela. Se o problema continuar, informe a empresa ou a administração antes de repetir o trabalho.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
import AppVersionControls from '../components/AppVersionControls';
