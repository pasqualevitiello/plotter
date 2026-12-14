import type { Metadata } from "next";
import { MotionGallery, type MotionStudy } from "@/components/motion-gallery";
import { ClockworkButterfly } from "@/components/plotter/clockwork-butterfly/preview";
import { duration as flightDuration } from "@/components/plotter/clockwork-butterfly/score";
import { EiffelTower } from "@/components/plotter/eiffel-tower/preview";
import { duration as orbitDuration } from "@/components/plotter/eiffel-tower/score";
import { MokaPot } from "@/components/plotter/moka-pot/preview";
import { duration as mokaDuration } from "@/components/plotter/moka-pot/score";
import { OneCirclePreview } from "@/components/plotter/one-circle-preview";
import { Pantheon } from "@/components/plotter/pantheon/preview";
import { duration as pantheonDuration } from "@/components/plotter/pantheon/score";
import { RacingYacht } from "@/components/plotter/racing-yacht/preview";
import { duration as yachtDuration } from "@/components/plotter/racing-yacht/score";
import { silkPeriod } from "@/components/plotter/silk-lift";
import { Veiltail } from "@/components/plotter/veiltail/preview";
import { duration as swimDuration } from "@/components/plotter/veiltail/score";
import { PageIntro } from "@/components/sheet";
import { SiteShell } from "@/components/site-shell";

const experiments: MotionStudy[] = [
  {
    id: "silk-iris-animation",
    label: `${silkPeriod} s loop`,
    title: "Silk lift",
    description:
      "Ninety straight lines form a star inside a circle. The rim splits into two hoops that twist apart, drawing an hourglass in wire.",
    preview: <OneCirclePreview study="silk" />,
  },
  {
    id: "clockwork-butterfly-animation",
    label: `${flightDuration} s loop`,
    title: "Clockwork butterfly",
    description:
      "Four wings lift off the page. The traces follow each wingbeat and turn until the butterfly settles back into its original 452-unit span.",
    preview: <ClockworkButterfly />,
  },
  {
    id: "veiltail-animation",
    label: `${swimDuration} s loop`,
    title: "Veiltail",
    description:
      "A fish lifts from the drawing and banks toward you. A bend travels down its spine to the tail, whose tips return to their original 240-unit span.",
    preview: <Veiltail />,
  },
  {
    id: "pantheon-animation",
    label: `${pantheonDuration} s loop`,
    title: "Pantheon",
    description:
      "The Pantheon rises from its street plan. A cut through the dome shows how a sphere fits the hall, spanning its full width and reaching from floor to crown.",
    preview: <Pantheon />,
  },
  {
    id: "eiffel-tower-animation",
    label: `${orbitDuration} s loop`,
    title: "Eiffel Tower",
    description:
      "From the front, four piers line up in pairs. Follow one foot around the dial as the view rises above the antenna and the platforms nest inside the square base.",
    preview: <EiffelTower />,
  },
  {
    id: "moka-pot-animation",
    label: `${mokaDuration} s loop`,
    title: "Moka pot",
    description:
      "The two chambers part and the lid swings open. Look under the threaded collar, then follow the filter plate, basket, and gasket as they slide back together.",
    preview: <MokaPot />,
  },
  {
    id: "racing-yacht-animation",
    label: `${yachtDuration} s loop`,
    title: "Racing yacht",
    description:
      "Eleven lines on the deck plan meet the ribs of the hull. The sails fill and the yacht heels. From above, watch the jib cross before the boom as the yacht tacks through 78°.",
    preview: <RacingYacht />,
  },
];

export const metadata: Metadata = { title: "3D experiments" };

export default function ExperimentsPage() {
  return (
    <SiteShell current="/3d">
      <PageIntro label="03 — Motion" title="3D experiments">
        Each loop begins with a flat drawing. Follow the lines as they lift,
        turn, and settle back into place.
      </PageIntro>
      <MotionGallery
        id="experiments"
        label="03.1 — From 2D to 3D"
        studies={experiments}
      />
    </SiteShell>
  );
}
