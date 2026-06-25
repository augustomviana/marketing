//src/hooks/useTags.ts
import { useState, useCallback } from "react";
import { Socket } from "socket.io-client";
import { ClientToServerEvents } from "@/types/socketEvents";
import type { Tag } from "@/types/Tag";

export const useTags = (
  socket: Socket<ClientToServerEvents> | null,
  sessionId: string | null
) => {
  const [tagsList, setTagsList] = useState<Tag[]>([]);
  const [tagsLoading, setTagsLoading] = useState(false);
  const [tagsError, setTagsError] = useState<string | null>(null);

  const fetchTags = useCallback(() => {
    if (!socket || !sessionId) {
      console.warn("fetchTags: socket or sessionId missing");
      return;
    }

    setTagsLoading(true);
    setTagsError(null);

    socket.emit("get-tags", { sessionId });

    socket.once("tags-data", (data: Tag[]) => {
      setTagsList(data);
      setTagsLoading(false);
    });

    socket.once("tags-error", (error: string) => {
      setTagsError(error);
      setTagsLoading(false);
    });
  }, [socket, sessionId]);

  const assignTag = useCallback((contactId: string, tagId: string) => {
    if (!socket || !sessionId) {
      console.warn("assignTag: socket or sessionId missing");
      return;
    }

    socket.emit("assign-tag", {
      sessionId,
      contactId,
      tagId,
    });
  }, [socket, sessionId]);

  return {
    tagsList,
    tagsLoading,
    tagsError,
    fetchTags,
    assignTag,
    setTagsList,
    setTagsLoading,
    setTagsError,
  };
};
