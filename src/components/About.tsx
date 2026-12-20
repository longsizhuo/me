import { useRef } from "react";
import GitHubIcon from "@mui/icons-material/GitHub";
import { useInView } from "motion/react";
import { useTranslation } from "react-i18next";
import { SectionWrapper } from "../hoc";
import { styles } from "../styles";
import { useGithubProfile } from "../content/useGithubProfile";

const profile = "https://github.com/longsizhuo";
const stats = [
  { key: "followers", href: "?tab=followers" },
  { key: "publicRepos", href: "?tab=repositories" },
  { key: "contributions", href: "#js-contribution-activity-description" },
] as const;

const About = () => {
  const { t, i18n } = useTranslation();
  const github = useGithubProfile();
  const profileRef = useRef<HTMLDivElement>(null);
  const visible = useInView(profileRef);

  return (
    <div ref={profileRef} data-github-visible={visible || undefined}>
      <p className={styles.sectionSubText}>{t("about.subtitle")}</p>
      <h2 className={styles.sectionHeadText}>{t("about.title")}</h2>

      <p className="mt-4 text-secondary text-[17px] max-w-3xl leading-[30px]">{t("about.description")}</p>

      <div
        className="mt-8 grid grid-cols-3 gap-2 sm:gap-6 max-w-[34rem]"
        data-github-stats={github.updatedAt}
      >
        {stats.map(({ key, href }) => (
          <a
            key={key}
            href={profile + href}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-tertiary px-1 sm:px-3 py-4 rounded-xl text-center hover:bg-[#211945] focus-visible:outline-2 focus-visible:outline-violet-300"
          >
            <p className="text-white font-bold text-[22px] sm:text-[28px]">
              {github.stats[key].toLocaleString(i18n.language)}
            </p>
            <p className="text-secondary text-[11px] sm:text-[14px] text-balance wrap-anywhere">
              {t(`about.${key}`)}
            </p>
          </a>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" data-github-pins>
        {github.repos.slice(0, 4).map((repo) => (
          <a
            key={repo.url}
            href={repo.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-start gap-3 rounded-2xl bg-tertiary p-5 hover:bg-[#211945] focus-visible:outline-2 focus-visible:outline-violet-300"
          >
            <span
              aria-hidden="true"
              className="relative grid size-12 place-items-center rounded-full bg-black-100 text-secondary"
            >
              <GitHubIcon />
              <img
                src={repo.avatar}
                alt=""
                loading="lazy"
                width={48}
                height={48}
                className="absolute inset-0 rounded-full bg-white"
                onError={(event) => {
                  event.currentTarget.hidden = true;
                }}
              />
            </span>
            <h3 className="text-white text-base font-semibold wrap-anywhere">{repo.name}</h3>
            <p className="text-secondary text-sm leading-6 line-clamp-3">{repo.description}</p>
            <p className="mt-auto text-secondary text-sm">
              ★ {repo.stargazerCount.toLocaleString(i18n.language)} ·{" "}
              {repo.forkCount.toLocaleString(i18n.language)} {i18n.language === "zh" ? "次复刻" : "forks"}
            </p>
          </a>
        ))}
      </div>
    </div>
  );
};

const AboutWithWrapper = SectionWrapper(About, "about");
export default AboutWithWrapper;
