"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ModalLayout, ModalSidebar, ModalContent } from "@/components/ui/modal-layout";
import {
  Settings,
  Box,
  Key,
  Palette,
  Shield,
  X,
  CreditCard,
  Coins,
  WalletCards,
  Users,
  Gift,
  ReceiptText,
  CircleHelp
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/loading-state";
import { Save } from 'lucide-react';
import { DefaultService } from "@lib/api";
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { CONFIG_KEYS } from '@/lib/hooks/useConfig';
import { listApiKeys } from '@/lib/api/userApiKeys';
import { logger } from '@/lib/utils/logger';
import { cn } from '@/utils';
import { pixelClass } from '@/components/ui/pixel-primitives';

import { GeneralTab } from './tabs/GeneralTab';
import { ModelsTab } from './tabs/ModelsTab';
import { StylesTab } from './tabs/StylesTab';
import { UserApiKeysTab } from './tabs/UserApiKeysTab';
import { SessionsTab } from './tabs/SessionsTab';

export type SettingsTabType = 'general' | 'keys' | 'sessions' | 'models' | 'styles';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: SettingsTabType;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  defaultTab,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabType>(defaultTab || 'general');
  const [activeMenuLabel, setActiveMenuLabel] = useState('个人设置');

  // Update active tab when defaultTab changes or modal opens
  useEffect(() => {
    if (isOpen && defaultTab) {
      setActiveTab(defaultTab);
      setActiveMenuLabel('个人设置');
    }
  }, [isOpen, defaultTab]);
  const [config, setConfig] = useState<any>({});
  const [models, setModels] = useState<any[]>([]);
  const [configuredProviders, setConfiguredProviders] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { confirm, ConfirmDialog } = useConfirm();
  const queryClient = useQueryClient();

  const menuGroups: Array<{
    title: string;
    items: { id: SettingsTabType; label: string; icon: React.ElementType; disabled?: boolean }[];
  }> = [
    {
      title: '订阅和充值',
      items: [
        { id: 'general', label: '订阅套餐', icon: CreditCard },
        { id: 'models', label: '模型超市', icon: Box },
        { id: 'keys', label: '充值积分', icon: Coins },
      ],
    },
    {
      title: '权益和账单',
      items: [
        { id: 'sessions', label: '团队权益', icon: WalletCards },
        { id: 'styles', label: '奖励中心', icon: Gift },
        { id: 'general', label: '账单记录', icon: ReceiptText },
      ],
    },
    {
      title: '通用设置',
      items: [
        { id: 'general', label: '个人设置', icon: Settings },
        { id: 'sessions', label: '团队设置', icon: Users },
      ],
    },
    {
      title: '帮助与支持',
      items: [
        { id: 'styles', label: '使用教程', icon: CircleHelp },
      ],
    },
  ];

  // Filtered models based on configured API keys
  const filteredModels = useMemo(() => {
    return models.filter(model => configuredProviders.has(model.provider));
  }, [models, configuredProviders]);

  // Fetch settings data
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [configRes, modelsRes, apiKeys] = await Promise.all([
        DefaultService.getSystemConfig(),
        DefaultService.getModelsConfig(),
        listApiKeys(false)
      ]);
      setConfig(configRes.data || {});

      // Get configured providers
      const activeProviders = new Set(apiKeys.filter(k => k.isActive).map(k => k.provider));
      setConfiguredProviders(activeProviders);

      // Backend returns grouped HashMaps by type; flatten for the settings UI
      const allModels: any[] = [];
      const modelData = modelsRes.data as Record<string, Record<string, any>> | null | undefined;
      if (modelData) {
        Object.values(modelData.image || {}).forEach(m => allModels.push(m));
        Object.values(modelData.video || {}).forEach(m => allModels.push(m));
        Object.values(modelData.llm || {}).forEach(m => allModels.push(m));
        Object.values(modelData.audio || {}).forEach(m => allModels.push(m));
        Object.values(modelData.lyrics || {}).forEach(m => allModels.push(m));
        Object.values(modelData.music || {}).forEach(m => allModels.push(m));
      }
      setModels(allModels);
    } catch (error) {
      logger.error("[Settings] Failed to load settings:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchData();
    }
  }, [isOpen, fetchData]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await DefaultService.updateSystemConfig(config);
      
      // Invalidate React Query cache to trigger ModelInitializer refresh
      queryClient.invalidateQueries({ queryKey: CONFIG_KEYS.models() });
      
      // Refresh local models state
      await fetchData();
      
      // Show success message using confirm dialog
      confirm({
        title: '保存成功',
        description: '默认模型配置已更新。',
        confirmText: '确定',
        onConfirm: () => {}
      });
    } catch (error) {
      logger.error("Failed to save settings", error);
      confirm({
        title: '保存失败',
        description: error instanceof Error ? error.message : "未知错误",
        confirmText: '确定',
        variant: 'destructive',
        onConfirm: () => {}
      });
    } finally {
      setSaving(false);
    }
  };

  const handleModelAdded = (newModel: any) => {
    setModels(prev => [...prev, newModel]);
    // Invalidate React Query cache to ensure consistency elsewhere
    queryClient.invalidateQueries({ queryKey: CONFIG_KEYS.models() });
  };

  return (
    <>
      <ConfirmDialog />
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn(pixelClass.modal, "p-0 outline-none [&_.dialog-close-button]:hidden")}>
        <DialogDescription className="sr-only">
          系统设置面板，可管理默认模型、风格、密钥、会话和系统配置。
        </DialogDescription>
        <DialogTitle className="sr-only">账户设置</DialogTitle>
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-4 top-4 z-20 h-8 w-8 rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
          onClick={onClose}
        >
          <X className="h-5 w-5" />
        </Button>

        <ModalLayout className="h-full">
          {/* Sidebar Navigation */}
          <ModalSidebar className={pixelClass.modalSidebar}>
            <nav className="flex-1 overflow-y-auto px-3.5 py-5">
              {menuGroups.map((group) => (
                <div key={group.title} className="mb-5">
                  <div className="mb-2 px-2 text-xs font-semibold text-zinc-500">
                    {group.title}
                  </div>
                  <div className="space-y-1">
                    {group.items.map((item) => (
                      <button
                        key={`${group.title}-${item.label}`}
                        onClick={() => {
                          setActiveTab(item.id);
                          setActiveMenuLabel(item.label);
                        }}
                        className={cn(
                          'flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-sm font-semibold transition-colors',
                          activeMenuLabel === item.label
                            ? 'border border-white bg-transparent text-white'
                            : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white'
                        )}
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/[0.055]">
                          <item.icon className="h-4 w-4" />
                        </span>
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
            
            {/* Footer / Version Info */}
            <div className="space-y-4 px-5 pb-5 text-sm font-semibold text-zinc-400">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400">
                  <Settings className="h-4 w-4" />
                </span>
                <span>v2.10.2</span>
              </div>
              <div className="flex cursor-pointer items-center gap-3 text-red-400 transition-colors hover:text-red-300" onClick={onClose}>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-red-400">
                  <X className="h-4 w-4" />
                </span>
                <span>退出账号</span>
              </div>
            </div>
          </ModalSidebar>

          {/* Main Content Area */}
          <ModalContent className={pixelClass.modalContent}>
          
            {/* Scrollable Content */}
            <ScrollArea className="flex-1">
                <div className="px-8 py-8 pb-20">
                    {loading ? (
                        <div className="max-w-3xl mx-auto">
                            <LoadingState message="加载设置中..." />
                        </div>
                    ) : (
                        <>
                            {activeTab === 'general' && (
                                <div className="max-w-4xl mx-auto">
                                    <GeneralTab
                                        config={config}
                                        setConfig={setConfig}
                                        models={filteredModels}
                                        onSave={handleSave}
                                        saving={saving}
                                    />
                                </div>
                            )}
                            {activeTab === 'keys' && (
                                <div className="max-w-5xl mx-auto">
                                    <UserApiKeysTab
                                        models={models}
                                        configuredProviders={configuredProviders}
                                        onNavigateToModels={() => setActiveTab('models')}
                                    />
                                </div>
                            )}
                            {activeTab === 'sessions' && (
                                <div className="max-w-5xl mx-auto">
                                    <SessionsTab />
                                </div>
                            )}
                            {activeTab === 'models' && (
                                <div className="max-w-5xl mx-auto">
                                    <ModelsTab
                                        models={filteredModels}
                                        configuredProviders={configuredProviders}
                                        config={config}
                                        setConfig={setConfig}
                                        availableModels={models}
                                        onNavigateToKeys={() => setActiveTab('keys')}
                                        onRefreshModels={fetchData}
                                        onSave={handleSave}
                                        saving={saving}
                                        onModelAdded={handleModelAdded}
                                    />
                                </div>
                            )}
                            {activeTab === 'styles' && (
                                <div className="max-w-6xl mx-auto">
                                    <StylesTab />
                                </div>
                            )}
                        </>
                    )}
                </div>
            </ScrollArea>
          </ModalContent>
        </ModalLayout>
      </DialogContent>
    </Dialog>
    </>
  );
};
