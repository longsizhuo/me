export interface ProjectOverlayProps {
  open: boolean;
  onClose: () => void;
  onBack: () => void;
  title?: string;
  description?: string;
  photos?: string[];
  githubUrl?: string;
  liveUrl?: string;
}

export interface ExperienceCardProps {
  experience: {
    title: string;
    company_name: string;
    icon: string;
    iconBg: string;
    date: string;
    points: string[];
  };
}
