import React from "react";
import { Composition, staticFile } from "remotion";
import { Lesson, Timeline } from "./Lesson";

// Pass --props=./props.json with {"lesson":"move-clone-copy"}; the timeline comes from narrate_kokoro.py.
export const Root: React.FC = () => (
  <Composition
    id="Lesson"
    component={Lesson}
    width={1920}
    height={1080}
    fps={30}
    durationInFrames={30}
    defaultProps={{ lesson: "move-clone-copy", timeline: null as Timeline | null }}
    calculateMetadata={async ({ props }) => {
      const timeline: Timeline = await (await fetch(staticFile(`${props.lesson}/timeline.json`))).json();
      return { durationInFrames: timeline.frames, props: { ...props, timeline } };
    }}
  />
);
