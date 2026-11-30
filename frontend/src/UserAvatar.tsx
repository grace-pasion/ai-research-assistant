import { useEffect, useState } from "react";

type UserAvatarProps = {
  name: string;
  profilePicture?: string | null;
};

export function UserAvatar({ name, profilePicture }: UserAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [profilePicture]);

  const initial = name.trim().slice(0, 1).toUpperCase() || "?";

  return (
    <span className="avatar" aria-hidden="true">
      {profilePicture && !imageFailed
        ? <img src={profilePicture} alt="" onError={() => setImageFailed(true)} />
        : initial}
    </span>
  );
}
