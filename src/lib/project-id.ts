export type ExpoProjectIdInput = {
  expoConfigProjectId?: string | null;
  easConfigProjectId?: string | null;
  envProjectId?: string | null;
};

function clean(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** Ordem pedida: extra.eas.projectId → easConfig.projectId → EXPO_PUBLIC_EAS_PROJECT_ID. */
export function resolveExpoProjectId(input: ExpoProjectIdInput): string | undefined {
  return (
    clean(input.expoConfigProjectId) ??
    clean(input.easConfigProjectId) ??
    clean(input.envProjectId)
  );
}
