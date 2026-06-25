import * as React from "react";

export const Input = React.forwardRef((props, ref) => (
  <input
    ref={ref}
    className="border rounded px-2 py-1 w-full"
    {...props}
  />
));
Input.displayName = "Input";
