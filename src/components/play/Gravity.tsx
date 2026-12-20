import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import AppBar from "@mui/material/AppBar";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { startGravity } from "./gravity-world";
import "./gravity.css";

type World = ReturnType<typeof startGravity>;

function Field({ world, calm }: { world: RefObject<World | undefined>; calm: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const field = stage.current!;
    let width = 0,
      height = 0;
    const init = () => {
      if (
        !field.clientWidth ||
        !field.clientHeight ||
        (width === field.clientWidth && height === field.clientHeight)
      ) {
        return;
      }
      width = field.clientWidth;
      height = field.clientHeight;
      world.current?.dispose();
      world.current = startGravity(field, calm);
    };
    init();
    const observer = new ResizeObserver(init);
    observer.observe(field);
    return () => {
      observer.disconnect();
      world.current?.dispose();
      world.current = undefined;
    };
  }, [world, calm]);
  return <div ref={stage} className="fall-field" aria-hidden="true" />;
}

export default function Gravity({ zh, close }: { zh: boolean; close: () => void }) {
  const world = useRef<World | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");

  function restore() {
    if (timer.current !== undefined) {
      return;
    }
    world.current?.restore();
    if (reduced) {
      close();
      return;
    }
    timer.current = window.setTimeout(close, 470);
  }
  useEffect(() => {
    return () => window.clearTimeout(timer.current);
  }, []);

  return (
    <Dialog
      open
      fullScreen
      className="fall-room"
      aria-labelledby="gravity-title"
      data-play-ui=""
      transitionDuration={reduced ? 0 : undefined}
      onClose={restore}
      onKeyDown={(event) => {
        if (event.shiftKey && event.code === "KeyG") {
          event.preventDefault();
          restore();
        }
      }}
    >
      <AppBar position="static" color="default">
        <Toolbar className="fall-tools" variant="dense">
          <Typography variant="subtitle1" id="gravity-title" sx={{ flexGrow: 1 }}>
            {zh ? "重力模式" : "Gravity"}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ flexGrow: 1, display: { xs: "none", md: "block" } }}
          >
            {zh ? "拖住碎片甩出去，点空白处弹起" : "Drag to throw. Tap an empty spot to bounce."}
          </Typography>
          <Button onClick={() => world.current?.pulse()}>{zh ? "弹起" : "Bounce"}</Button>
          <Button className="fall-restore" color="inherit" onClick={restore}>
            {zh ? "复原" : "Restore"}
          </Button>
        </Toolbar>
      </AppBar>
      <Field world={world} calm={reduced} />
    </Dialog>
  );
}
