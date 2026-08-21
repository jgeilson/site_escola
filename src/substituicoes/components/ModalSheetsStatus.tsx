import React, { useState, useEffect } from "react";
import {
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  FileSpreadsheet,
  Download
} from "lucide-react";

interface ModalSheetsStatusProps {
  onClose: () => void;
  onSync: () => Promise<void>;
  onLoadFromSheets?: () => Promise<void>;
  isSyncing: boolean;
}

interface SheetsStatusData {
  configured: boolean;
  hasCredentials: boolean;
  hasClientEmail: boolean;
  serviceAccountEmail: string | null;
  spreadsheetId: string | null;
  fullSpreadsheetId: string | null;
  lastSync: {
    timestamp: string | null;
    success: boolean;
    error: string | null;
  };
  missingItems: string[];
}

export const ModalSheetsStatus: React.FC<ModalSheetsStatusProps> = ({
  onClose,
  onSync,
  onLoadFromSheets,
  isSyncing,
}) => {
  const [status, setStatus] = useState<SheetsStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      setFetchError(null);
      const res = await fetch("/api/sheets/status");
      
      if (!res.ok) {
        let errText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errText.substring(0, 100)}`);
      }
      
      const data = await res.json();
      setStatus(data);
    } catch (e: any) {
      console.error("fetchStatus error:", e);
      setStatus(null);
      setFetchError(e.message || "Erro desconhecido ao chamar API.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleCopyEmail = () => {
    if (status?.serviceAccountEmail) {
      navigator.clipboard.writeText(status.serviceAccountEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleManualSync = async () => {
    setActionMessage(null);
    try {
      await onSync();
      await fetchStatus();
      setActionMessage({ type: "success", text: "Dados enviados com sucesso para a planilha!" });
    } catch (e: any) {
      setActionMessage({ type: "error", text: e.message || "Erro ao sincronizar." });
      await fetchStatus();
    }
  };

  const [debugInfo, setDebugInfo] = useState<any>(null);

  const handleDebugConnection = async () => {
    setActionMessage(null);
    setDebugInfo({ loading: true });
    try {
      const res = await fetch("/api/sheets/debug");
      const data = await res.json();
      setDebugInfo(data);
    } catch (e: any) {
      setDebugInfo({ error: e.message || "Erro de rede ao debugar." });
    }
  };

  const handleManualLoad = async () => {
    if (!onLoadFromSheets) return;
    setActionMessage(null);
    try {
      await onLoadFromSheets();
      setActionMessage({ type: "success", text: "Dados carregados da planilha com sucesso!" });
    } catch (e: any) {
      setActionMessage({ type: "error", text: e.message || "Erro ao carregar dados da planilha." });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-zinc-200 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900 leading-tight">
                Status do Google Sheets
              </h3>
              <p className="text-xs text-zinc-500">
                Diagnóstico de conexão e sincronização em nuvem
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 text-sm">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-zinc-500 gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-emerald-600" />
              <span>Verificando status da planilha...</span>
            </div>
          ) : !status ? (
            <div className="p-4 rounded-xl bg-red-50 text-red-800 border border-red-200 flex items-start gap-3 flex-col">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Serviço de Sheets indisponível</p>
                  <p className="text-xs mt-1">Não foi possível obter o status da conexão.</p>
                </div>
              </div>
              {fetchError && (
                <div className="mt-2 p-2 bg-red-100 rounded text-xs font-mono w-full break-all">
                  {fetchError}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* General Connection Status */}
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  status.configured && (!status.lastSync.timestamp || status.lastSync.success)
                    ? "bg-emerald-50/80 border-emerald-200 text-emerald-900"
                    : "bg-amber-50/80 border-amber-200 text-amber-900"
                }`}
              >
                {status.configured && (!status.lastSync.timestamp || status.lastSync.success) ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="font-semibold text-sm">
                    {status.configured
                      ? status.lastSync.error
                        ? "Atenção com a Permissão da Planilha"
                        : "Conexão com Google Sheets Pronta"
                      : "Configuração Incompleta no Servidor"}
                  </p>
                  <p className="text-xs leading-relaxed opacity-90">
                    {status.configured
                      ? status.lastSync.error
                        ? status.lastSync.error
                        : "A aplicação está pronta para gravar e sincronizar dados automaticamente."
                      : `Faltando: ${status.missingItems.join(", ")}`}
                  </p>
                </div>
              </div>

              {/* Service Account Email Card */}
              {status.serviceAccountEmail ? (
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-700 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-600" />
                      E-mail da Conta de Serviço (Google Cloud):
                    </span>
                    <button
                      onClick={handleCopyEmail}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-1 rounded-md transition-colors"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar E-mail</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="p-2.5 bg-white border border-zinc-200 rounded-lg text-xs font-mono text-zinc-800 break-all select-all">
                    {status.serviceAccountEmail}
                  </div>
                  <p className="text-xs text-zinc-500 leading-tight">
                    👉 <strong>Importante:</strong> Abra sua planilha no Google Sheets, clique em <strong>Compartilhar</strong> e adicione este e-mail como <strong>Editor</strong>.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-600">
                  ⚠️ <strong>E-mail da conta de serviço não identificado:</strong> Certifique-se de que a variável de ambiente <code>GOOGLE_CREDENTIALS_JSON</code> contém o JSON completo da chave fornecida pelo Google Cloud (com <code>client_email</code> e <code>private_key</code>).
                </div>
              )}

              {/* Spreadsheet ID & Last Sync Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl">
                  <span className="text-zinc-500 font-medium block">ID da Planilha:</span>
                  <span className="font-mono text-zinc-800 font-semibold block mt-0.5 truncate" title={status.fullSpreadsheetId || ""}>
                    {status.fullSpreadsheetId || "Não definido"}
                  </span>
                </div>

                <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl">
                  <span className="text-zinc-500 font-medium block">Última Sincronização:</span>
                  <span className="font-medium text-zinc-800 block mt-0.5">
                    {status.lastSync.timestamp
                      ? new Date(status.lastSync.timestamp).toLocaleTimeString("pt-BR") +
                        (status.lastSync.success ? " (Sucesso)" : " (Falhou)")
                      : "Nenhuma ainda"}
                  </span>
                </div>
              </div>

              {debugInfo && (
                <div className="p-3 bg-zinc-900 text-zinc-300 font-mono text-xs rounded-xl overflow-x-auto whitespace-pre-wrap max-h-48 overflow-y-auto">
                  {debugInfo.loading ? "Executando teste direto na API do Google..." : JSON.stringify(debugInfo, null, 2)}
                </div>
              )}

              {/* Action Message Feedback */}
              {actionMessage && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                    actionMessage.type === "success"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-red-50 text-red-800 border border-red-200"
                  }`}
                >
                  {actionMessage.type === "success" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <span>{actionMessage.text}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-zinc-100 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-3">
          {status?.fullSpreadsheetId && (
            <div className="flex gap-2">
              <a
                href={`https://docs.google.com/spreadsheets/d/${status.fullSpreadsheetId}/edit`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 font-medium"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir Planilha</span>
              </a>
              <button
                type="button"
                onClick={handleDebugConnection}
                className="inline-flex items-center gap-1.5 text-xs text-amber-600 hover:text-amber-800 font-medium ml-2"
              >
                <span>Debugger Vercel</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 ml-auto">
            {onLoadFromSheets && status?.configured && (
              <button
                type="button"
                onClick={handleManualLoad}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-xl transition-colors disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Carregar da Planilha</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing || !status?.configured}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              <span>{isSyncing ? "Sincronizando..." : "Sincronizar Agora"}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
