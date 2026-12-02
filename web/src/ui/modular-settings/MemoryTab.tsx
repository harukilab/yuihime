import React from 'react';
import { IdentitiesTab } from '../IdentitiesTab';
import { DreamsTab } from '../DreamsTab';
import { ArchiveTab } from '../ArchiveTab';

interface MemoryTabProps {
  identities: any[];
  activePersonaId: string;
  setActivePersonaId: (id: string) => void;
  NEURAL_CORES: any[];
  onRefreshIdentities?: () => Promise<void>;
  onAddLog: (type: 'user' | 'agent', content: string) => void;
  dreams: any[];
  handleConsolidate: () => void;
  handleDream: () => void;
  isThinking: boolean;
  logs: any[];
  memories: any[];
  setMemories: React.Dispatch<React.SetStateAction<any[]>>;
  activeSessionId: string;
  knowledge: any[];
  memorySearchQuery: string;
  setMemorySearchQuery: (val: string) => void;
  handleExtractKnowledge: () => void;
  backgroundLogs: any[];
  showSystemLogs: boolean;
  setShowSystemLogs: (val: boolean) => void;
  reasoningIterations: any[];
}

export const MemoryTab: React.FC<MemoryTabProps> = ({
  identities,
  activePersonaId,
  setActivePersonaId,
  NEURAL_CORES,
  onRefreshIdentities,
  onAddLog,
  dreams,
  handleConsolidate,
  handleDream,
  isThinking,
  logs,
  memories,
  activeSessionId,
  backgroundLogs,
  showSystemLogs,
  setShowSystemLogs,
  reasoningIterations,
}) => {
  const [activeSoulTab, setActiveSoulTab] = React.useState<string>('identities');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 bg-white/[0.02] border border-white/[0.03] p-1 rounded-2xl w-fit">
        {[
          { id: 'identities', label: 'Identities' },
          { id: 'archive', label: 'Archives' },
          { id: 'dreams', label: 'Dreams' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSoulTab(tab.id)}
            className={`px-4 py-2.5 rounded-xl text-[9px] uppercase font-mono tracking-widest transition-all cursor-pointer ${
              activeSoulTab === tab.id
                ? 'bg-amber-500 text-black font-extrabold'
                : 'text-white/40 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-[#0e0e14]/55 border border-white/5 rounded-3xl p-6">
        {activeSoulTab === 'identities' && (
          <IdentitiesTab
            identities={identities}
            activePersonaId={activePersonaId}
            setActivePersonaId={setActivePersonaId}
            NEURAL_CORES={NEURAL_CORES}
            onRefreshIdentities={onRefreshIdentities}
            onAddLog={onAddLog}
          />
        )}
        {activeSoulTab === 'dreams' && (
          <DreamsTab
            dreams={dreams}
            handleConsolidate={handleConsolidate}
            handleDream={handleDream}
            isThinking={isThinking}
          />
        )}
        {activeSoulTab === 'archive' && (
          <ArchiveTab
            logs={logs}
            backgroundLogs={backgroundLogs}
            memories={memories}
            showSystemLogs={showSystemLogs}
            setShowSystemLogs={setShowSystemLogs}
            reasoningIterations={reasoningIterations}
            activeSessionId={activeSessionId}
          />
        )}
      </div>
    </div>
  );
};
