import { fine, ink, type Layers, round } from "./projection";

// Paths are batched by line role, so intersecting braces share one ink pass.
export function Wireframe({ layers }: { layers: Layers }) {
  return layers.map(([alpha, data]) => {
    let d = "",
      x = NaN,
      y = NaN;
    for (let i = 0; i < data.length; i += 4) {
      const a = round(data[i]),
        b = round(data[i + 1]);
      if (x !== a || y !== b) d += `M${a} ${b}`;
      x = round(data[i + 2]);
      y = round(data[i + 3]);
      d += `L${x} ${y}`;
    }
    const role =
      alpha === ink ? "primary" : alpha === fine ? "secondary" : "guide";
    return <path key={alpha} data-plotter-role={role} d={d} />;
  });
}
