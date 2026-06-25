//frontend/src/components/ui/textarea.tsx

import * as React from "react";

export const Textarea = React.forwardRef((props, ref) => (
  <textarea
    ref={ref}
    className="border rounded px-2 py-1 w-full"
    {...props}
  />
));
Textarea.displayName = "Textarea";
