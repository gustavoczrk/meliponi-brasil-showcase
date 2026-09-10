import { Printer } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { getRastreioUrl } from '../utils/colmeiaId';

/**
 * @param {{ colmeia: { id: string, identificador?: string } | null, onClose: () => void }} props
 */
export default function QrCodeModal({ colmeia, onClose }) {
  if (!colmeia) return null;

  const rastreioUrl = getRastreioUrl(colmeia.id);

  return (
    <div className="fixed inset-0 z-[9999]">
      <div
        className="no-print absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative flex min-h-full items-center justify-center p-4">
        <div
          id="area-de-impressao"
          role="dialog"
          aria-modal="true"
          aria-label={`QR Code da colmeia ${colmeia.identificador}`}
          onClick={(e) => e.stopPropagation()}
          className="flex flex-col items-center rounded-lg bg-white p-8 shadow-xl"
        >
          <h2 className="mb-2 text-lg font-bold">Meliponi Brasil</h2>
          <p className="mb-6 w-full border-b pb-2 text-center font-mono text-gray-600">
            ID: {colmeia.identificador}
          </p>

          <div className="rounded-lg border-2 border-dashed border-gray-300 bg-white p-4">
            <QRCodeCanvas value={rastreioUrl} size={200} level="H" />
          </div>

          <div className="no-print mt-6 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-md px-4 py-2 text-gray-600 transition-colors hover:bg-gray-100"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex cursor-pointer items-center gap-2 rounded-md bg-green-600 px-4 py-2 text-white transition-colors hover:bg-green-700"
            >
              <Printer className="h-4 w-4" />
              Imprimir Etiqueta
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
