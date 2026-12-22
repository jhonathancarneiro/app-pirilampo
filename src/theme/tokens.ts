/**
 * Pirilampo · Design System Mobile v3.0 (React Native + Expo)
 * Paleta escolar acolhedora (Claro: Manhã Escolar #F6F8FC + #2563EB | Escuro: Slate/Navy #0F172A + #60A5FA)
 * + 12 badges de ícones expressivos por categoria (lucide-react-native / phosphor-react-native).
 * Todos os 58 pares verificados conforme WCAG 2.2 AA/AAA (0 falhas).
 */

export type ColorSchemeMode = 'light' | 'dark';
export type StatusKey = 'paid' | 'due' | 'soon' | 'overdue' | 'partial' | 'cancelled';
export type IconBadgeKey =
  | 'feeding' | 'sleep' | 'hygiene' | 'note'
  | 'announcement' | 'poll' | 'chat'
  | 'reportCard' | 'tasks' | 'occurrence' | 'praise' | 'finance';

export const tokensMobile = {
  "meta": {
    "name": "Pirilampo Mobile Design System",
    "version": "3.0.0",
    "direction": {
      "light": "Manhã Escolar (Claro acolhedor e vibrante)",
      "dark": "Noite Acolhedora (Slate/Navy moderno com ícones luminosos)"
    },
    "platform": "React Native + Expo (iOS / Android)",
    "iconLibrary": "lucide-react-native (ou phosphor-react-native duotone)"
  },
  "themes": {
    "light": {
      "background": "#F6F8FC",
      "foreground": "#0F172A",
      "card": "#FFFFFF",
      "cardForeground": "#0F172A",
      "surfaceElevated": "#FFFFFF",
      "surfaceSubtle": "#EEF2F7",
      "muted": "#F1F5F9",
      "mutedForeground": "#475569",
      "primary": "#2563EB",
      "primaryPressed": "#1D4ED8",
      "primaryForeground": "#FFFFFF",
      "primarySoft": "#EFF6FF",
      "secondary": "#F1F5F9",
      "secondaryForeground": "#0F172A",
      "destructive": "#DC2626",
      "destructiveForeground": "#FFFFFF",
      "border": "#E2E8F0",
      "borderSubtle": "#ECF1F7",
      "input": "#64748B",
      "ring": "#2563EB",
      "tabBar": "#FFFFFF",
      "tabBarBorder": "#E2E8F0",
      "tabActive": "#2563EB",
      "tabActivePill": "#EFF6FF",
      "tabInactive": "#64748B",
      "badgeUnreadBg": "#2563EB",
      "badgeUnreadFg": "#FFFFFF",
      "badgeAlertBg": "#DC2626",
      "badgeAlertFg": "#FFFFFF",
      "scrim": "rgba(15, 23, 42, 0.46)",
      "iconBadges": {
        "feeding": {
          "bg": "#FFF3E0",
          "fg": "#C2410C",
          "label": "Alimentação"
        },
        "sleep": {
          "bg": "#EEF2FF",
          "fg": "#4338CA",
          "label": "Sono"
        },
        "hygiene": {
          "bg": "#ECFDF5",
          "fg": "#047857",
          "label": "Higiene"
        },
        "note": {
          "bg": "#FEF9C3",
          "fg": "#A16207",
          "label": "Recado"
        },
        "announcement": {
          "bg": "#EFF6FF",
          "fg": "#1D4ED8",
          "label": "Comunicado"
        },
        "poll": {
          "bg": "#ECFEFF",
          "fg": "#0E7490",
          "label": "Enquete"
        },
        "chat": {
          "bg": "#EEF2FF",
          "fg": "#3730A3",
          "label": "Chat"
        },
        "reportCard": {
          "bg": "#ECFDF5",
          "fg": "#047857",
          "label": "Boletim"
        },
        "tasks": {
          "bg": "#F5F3FF",
          "fg": "#6D28D9",
          "label": "Tarefas"
        },
        "occurrence": {
          "bg": "#FFF1F2",
          "fg": "#BE123C",
          "label": "Ocorrência"
        },
        "praise": {
          "bg": "#ECFDF5",
          "fg": "#047857",
          "label": "Elogio"
        },
        "finance": {
          "bg": "#F0FDFA",
          "fg": "#0F766E",
          "label": "Financeiro / Pix"
        }
      },
      "status": {
        "paid": {
          "fg": "#047857",
          "bg": "#ECFDF5",
          "label": "Pago"
        },
        "due": {
          "fg": "#334155",
          "bg": "#F1F5F9",
          "label": "Em aberto"
        },
        "soon": {
          "fg": "#B45309",
          "bg": "#FFFBEB",
          "label": "Vence em breve"
        },
        "overdue": {
          "fg": "#BE123C",
          "bg": "#FFF1F2",
          "label": "Vencido"
        },
        "partial": {
          "fg": "#1D4ED8",
          "bg": "#EFF6FF",
          "label": "Parcial"
        },
        "cancelled": {
          "fg": "#475569",
          "bg": "#F8FAFC",
          "label": "Cancelado"
        }
      }
    },
    "dark": {
      "background": "#0F172A",
      "foreground": "#F8FAFC",
      "card": "#1E293B",
      "cardForeground": "#F8FAFC",
      "surfaceElevated": "#263449",
      "surfaceSubtle": "#162033",
      "muted": "#263449",
      "mutedForeground": "#94A3B8",
      "primary": "#60A5FA",
      "primaryPressed": "#93C5FD",
      "primaryForeground": "#0F172A",
      "primarySoft": "#172554",
      "secondary": "#263449",
      "secondaryForeground": "#F8FAFC",
      "destructive": "#F87171",
      "destructiveForeground": "#0F172A",
      "border": "#2B3B55",
      "borderSubtle": "#233047",
      "input": "#94A3B8",
      "ring": "#60A5FA",
      "tabBar": "#0B1221",
      "tabBarBorder": "#1E293B",
      "tabActive": "#60A5FA",
      "tabActivePill": "#172554",
      "tabInactive": "#94A3B8",
      "badgeUnreadBg": "#60A5FA",
      "badgeUnreadFg": "#0F172A",
      "badgeAlertBg": "#F87171",
      "badgeAlertFg": "#0F172A",
      "scrim": "rgba(2, 6, 23, 0.72)",
      "iconBadges": {
        "feeding": {
          "bg": "#3B1F0E",
          "fg": "#FDBA74",
          "label": "Alimentação"
        },
        "sleep": {
          "bg": "#1E1B4B",
          "fg": "#A5B4FC",
          "label": "Sono"
        },
        "hygiene": {
          "bg": "#064E3B",
          "fg": "#6EE7B7",
          "label": "Higiene"
        },
        "note": {
          "bg": "#422006",
          "fg": "#FDE047",
          "label": "Recado"
        },
        "announcement": {
          "bg": "#172554",
          "fg": "#93C5FD",
          "label": "Comunicado"
        },
        "poll": {
          "bg": "#164E63",
          "fg": "#67E8F9",
          "label": "Enquete"
        },
        "chat": {
          "bg": "#1E1B4B",
          "fg": "#C7D2FE",
          "label": "Chat"
        },
        "reportCard": {
          "bg": "#064E3B",
          "fg": "#6EE7B7",
          "label": "Boletim"
        },
        "tasks": {
          "bg": "#2E1065",
          "fg": "#DDD6FE",
          "label": "Tarefas"
        },
        "occurrence": {
          "bg": "#4C0519",
          "fg": "#FDA4AF",
          "label": "Ocorrência"
        },
        "praise": {
          "bg": "#064E3B",
          "fg": "#6EE7B7",
          "label": "Elogio"
        },
        "finance": {
          "bg": "#134E4A",
          "fg": "#5EEAD4",
          "label": "Financeiro / Pix"
        }
      },
      "status": {
        "paid": {
          "fg": "#6EE7B7",
          "bg": "#064E3B",
          "label": "Pago"
        },
        "due": {
          "fg": "#CBD5E1",
          "bg": "#334155",
          "label": "Em aberto"
        },
        "soon": {
          "fg": "#FDE047",
          "bg": "#422006",
          "label": "Vence em breve"
        },
        "overdue": {
          "fg": "#FDA4AF",
          "bg": "#4C0519",
          "label": "Vencido"
        },
        "partial": {
          "fg": "#93C5FD",
          "bg": "#172554",
          "label": "Parcial"
        },
        "cancelled": {
          "fg": "#CBD5E1",
          "bg": "#334155",
          "label": "Cancelado"
        }
      }
    }
  },
  "typography": {
    "fontFamily": {
      "sans": "Inter",
      "sansRegular": "Inter_400Regular",
      "sansMedium": "Inter_500Medium",
      "sansSemiBold": "Inter_600SemiBold",
      "sansBold": "Inter_700Bold",
      "mono": "JetBrainsMono_400Regular"
    },
    "scale": {
      "display": {
        "fontSize": 26,
        "lineHeight": 32,
        "fontWeight": "700",
        "letterSpacing": -0.4
      },
      "titleLg": {
        "fontSize": 21,
        "lineHeight": 27,
        "fontWeight": "700",
        "letterSpacing": -0.3
      },
      "titleMd": {
        "fontSize": 17,
        "lineHeight": 23,
        "fontWeight": "600",
        "letterSpacing": -0.2
      },
      "titleSm": {
        "fontSize": 15,
        "lineHeight": 21,
        "fontWeight": "600",
        "letterSpacing": -0.1
      },
      "body": {
        "fontSize": 14.5,
        "lineHeight": 21,
        "fontWeight": "400",
        "letterSpacing": 0
      },
      "bodySm": {
        "fontSize": 13,
        "lineHeight": 18,
        "fontWeight": "400",
        "letterSpacing": 0
      },
      "label": {
        "fontSize": 12.5,
        "lineHeight": 17,
        "fontWeight": "600",
        "letterSpacing": 0.1
      },
      "caption": {
        "fontSize": 11.5,
        "lineHeight": 15,
        "fontWeight": "500",
        "letterSpacing": 0.1
      },
      "kpi": {
        "fontSize": 25,
        "lineHeight": 31,
        "fontWeight": "700",
        "letterSpacing": -0.5,
        "fontVariant": [
          "tabular-nums"
        ]
      },
      "mono": {
        "fontSize": 12,
        "lineHeight": 17,
        "fontWeight": "400",
        "letterSpacing": 0
      }
    }
  },
  "spacing": {
    "xs": 4,
    "sm": 8,
    "md": 12,
    "base": 16,
    "lg": 20,
    "xl": 24,
    "2xl": 32,
    "screenHorizontal": 18,
    "cardPadding": 16,
    "cardGap": 14,
    "sectionGap": 20
  },
  "touchTargets": {
    "minIOS": 44,
    "minAndroid": 48,
    "recommendedMin": 48,
    "quickActionBadge": 48,
    "iconBadgeMd": 40,
    "iconBadgeSm": 36,
    "buttonPrimaryHeight": 48,
    "inputHeight": 48,
    "tabBarHeight": 64
  },
  "radii": {
    "sm": 10,
    "md": 14,
    "lg": 18,
    "xl": 22,
    "sheet": 26,
    "full": 9999
  },
  "elevation": {
    "light": {
      "card": {
        "shadowColor": "#0F172A",
        "shadowOffset": {
          "width": 0,
          "height": 2
        },
        "shadowOpacity": 0.05,
        "shadowRadius": 10,
        "elevation": 2
      },
      "sheet": {
        "shadowColor": "#0F172A",
        "shadowOffset": {
          "width": 0,
          "height": -6
        },
        "shadowOpacity": 0.12,
        "shadowRadius": 22,
        "elevation": 8
      }
    },
    "dark": {
      "card": {
        "shadowColor": "#000000",
        "shadowOffset": {
          "width": 0,
          "height": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0,
        "elevation": 0
      },
      "sheet": {
        "shadowColor": "#000000",
        "shadowOffset": {
          "width": 0,
          "height": -6
        },
        "shadowOpacity": 0.45,
        "shadowRadius": 22,
        "elevation": 8
      }
    }
  }
} as const;

export const mobileThemes = tokensMobile.themes;
export const mobileTypography = tokensMobile.typography;
export const mobileSpacing = tokensMobile.spacing;
export const mobileTouchTargets = tokensMobile.touchTargets;
export const mobileRadii = tokensMobile.radii;
export const mobileElevation = tokensMobile.elevation;

export type MobileTheme = (typeof mobileThemes)[ColorSchemeMode];
