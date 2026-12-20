import { lazy, Suspense } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Snackbar from "@mui/material/Snackbar";
import Typography from "@mui/material/Typography";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import FlightTakeoff from "@mui/icons-material/FlightTakeoff";
import Code from "@mui/icons-material/Code";
import VerticalAlignBottom from "@mui/icons-material/VerticalAlignBottom";
import type { Mode } from "./events";

const Lens = lazy(() => import("./Lens"));
const Gravity = lazy(() => import("./Gravity"));
const theme = createTheme({ palette: { mode: "dark" } });

type Props = {
  mode: Mode;
  change: (mode: Mode) => void;
  zh: boolean;
  anchor: HTMLButtonElement | null;
};

export default function Playground({ mode, change, zh, anchor }: Props) {
  function close() {
    change(null);
    anchor?.focus({ preventScroll: true });
  }

  function visitOwl() {
    close();
    requestAnimationFrame(() => {
      document.getElementById("openinvest")?.scrollIntoView();
      document.querySelector<HTMLButtonElement>(".oi-trigger")?.focus({ preventScroll: true });
    });
  }

  return (
    <ThemeProvider theme={theme}>
      {mode === "menu" && (
        <Menu className="play-menu" open anchorEl={anchor} onClose={close} data-play-ui="">
          <MenuItem data-action="owl" onClick={visitOwl}>
            <ListItemIcon>
              <FlightTakeoff fontSize="small" />
            </ListItemIcon>
            <ListItemText>{zh ? "去看雪鸮" : "Visit the owl"}</ListItemText>
          </MenuItem>
          <MenuItem data-action="lens" onClick={() => change("lens")}>
            <ListItemIcon>
              <Code fontSize="small" />
            </ListItemIcon>
            <ListItemText>{zh ? "开发者透视" : "Inspector"}</ListItemText>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ ml: 3, display: { xs: "none", sm: "block" } }}
            >
              ⇧ D
            </Typography>
          </MenuItem>
          <MenuItem data-action="gravity" onClick={() => change("gravity")}>
            <ListItemIcon>
              <VerticalAlignBottom fontSize="small" />
            </ListItemIcon>
            <ListItemText>{zh ? "重力模式" : "Gravity"}</ListItemText>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ ml: 3, display: { xs: "none", sm: "block" } }}
            >
              ⇧ G
            </Typography>
          </MenuItem>
        </Menu>
      )}
      <Suspense
        fallback={
          <Snackbar open message={zh ? "加载中…" : "Loading…"} action={<CircularProgress size={18} />} />
        }
      >
        {mode === "lens" && <Lens close={close} zh={zh} />}
        {mode === "gravity" && <Gravity close={close} zh={zh} />}
      </Suspense>
    </ThemeProvider>
  );
}
