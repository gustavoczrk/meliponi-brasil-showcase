import { BookOpen, Hexagon, QrCode, ScanLine, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const FLUXO_GERAL = [
  'O administrador cria a conta da empresa em Gestão B2B.',
  'A empresa cadastra colmeias e imprime o QR Code de cada uma.',
  'A empresa convida produtores na Equipe de Campo.',
  'O produtor escaneia o QR no campo e registra o manejo (com GPS).',
  'Empresa e admin acompanham manejos nos painéis.',
  'O cliente final escaneia o QR e vê a página pública de rastreio — sem login.',
];

const PAPEL_GUIAS = {
  admin: {
    title: 'Administrador',
    icon: Users,
    steps: [
      'Acesse Gestão de Clientes para criar empresas (Auth + perfil via RPC).',
      'Abra a lista de colmeias de cada empresa para auditar a operação.',
      'Use o dashboard para visão global e mapa operacional.',
      'Nos detalhes da colmeia, use Ver página pública para conferir o que o cliente final vê.',
    ],
    links: [
      { label: 'Dashboard', path: '/admin' },
      { label: 'Gestão de Clientes', path: '/admin/gestao' },
    ],
  },
  empresa: {
    title: 'Empresa',
    icon: Hexagon,
    steps: [
      'Cadastre colmeias em Gestão de Colmeias e defina o status (ativa, manutenção, inativa).',
      'Gere e imprima o QR Code — ele aponta para a URL pública /rastreio/:id.',
      'Convide produtores em Equipe de Campo para liberar o scanner em campo.',
      'Acompanhe manejos no Painel e nos detalhes de cada colmeia; exporte CSV quando precisar.',
    ],
    links: [
      { label: 'Painel da Empresa', path: '/empresa/painel' },
      { label: 'Gestão de Colmeias', path: '/empresa/colmeias' },
      { label: 'Equipe de Campo', path: '/empresa/equipe' },
    ],
  },
  produtor: {
    title: 'Produtor (campo)',
    icon: ScanLine,
    steps: [
      'Abra o Módulo de Campo e escaneie o QR da colmeia (ou cole o código).',
      'Preencha saúde, alimento, postura e observações; confirme o GPS.',
      'Sem internet, o manejo fica na fila e sincroniza quando a conexão voltar.',
      'Volte ao scanner para registrar a próxima colmeia.',
    ],
    links: [{ label: 'Módulo de Campo', path: '/produtor/scanner' }],
  },
};

function GuideSection({ title, icon, steps, links }) {
  const IconComponent = icon;

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100">
          <IconComponent className="h-5 w-5 text-emerald-700" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      </div>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {links?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {links.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-100 hover:text-emerald-800"
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

export default function GuiaDeUso() {
  const { role } = useAuth();
  const papelGuia = PAPEL_GUIAS[role];

  return (
    <div className="min-w-0 max-w-3xl space-y-8">
      <div>
        <div className="mb-2 flex items-center gap-2 text-emerald-700">
          <BookOpen className="h-6 w-6" />
          <span className="text-sm font-semibold uppercase tracking-wide">Documentação</span>
        </div>
        <h1 className="text-3xl font-bold text-slate-900">Guia de uso</h1>
        <p className="mt-2 text-sm text-slate-600">
          Referência rápida para operar o Meliponi Brasil no dia a dia.
        </p>
      </div>

      <section className="rounded-3xl border border-amber-100 bg-amber-50 p-6">
        <h2 className="text-lg font-semibold text-slate-900">Fluxo da operação</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-slate-700">
          {FLUXO_GERAL.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      {papelGuia && <GuideSection {...papelGuia} />}

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100">
            <QrCode className="h-5 w-5 text-slate-700" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Rastreio público (QR Code)</h2>
        </div>
        <ul className="space-y-2 text-sm text-slate-700">
          <li>Cada colmeia tem uma URL pública no formato <span className="font-mono text-xs">/rastreio/:id</span>.</li>
          <li>Quem escaneia o QR vê apenas dados liberados pela política do banco — sem login.</li>
          <li>Nos detalhes da colmeia, use <strong>Ver página pública</strong> para abrir a mesma visão do cliente.</li>
          <li>Use <strong>Ver QR Code</strong> para imprimir a etiqueta da colmeia.</li>
        </ul>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Dicas e suporte</h2>
        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          <li>
            <strong>Esqueci a senha:</strong> use o link na tela de login — o e-mail de redefinição depende do SMTP
            configurado no Supabase.
          </li>
          <li>
            <strong>App no celular:</strong> instale como PWA pelo prompt do navegador (útil para produtores em campo).
          </li>
          <li>
            <strong>Sem conexão:</strong> manejos ficam salvos localmente e sincronizam ao voltar online.
          </li>
        </ul>
      </section>
    </div>
  );
}
