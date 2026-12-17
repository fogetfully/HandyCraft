import { Skeleton } from "@mui/material";
import "./ProfileLoading.css";

export default function ProfileLoading() {
  return (
    <main className="profile-loading">
      <section className="profile-loading__card">
        <Skeleton
          variant="circular"
          sx={{
            width: {
              xs: 112,
              md: "clamp(112px, 11vw, 156px)",
            },
            height: {
              xs: 112,
              md: "clamp(112px, 11vw, 156px)",
            },
          }}
        />
        <div className="profile-loading__text">
          <Skeleton width="45%" height={38} />
          <Skeleton width="28%" height={24} />
          <Skeleton width="86%" height={24} />
          <Skeleton width="55%" height={20} />
        </div>
      </section>
      <section className="profile-loading__posts">
        <Skeleton width={180} height={34} />
        <div className="profile-loading__grid">
          <Skeleton variant="rounded" height={260} />
          <Skeleton variant="rounded" height={260} />
          <Skeleton variant="rounded" height={260} />
        </div>
      </section>
    </main>
  );
}
