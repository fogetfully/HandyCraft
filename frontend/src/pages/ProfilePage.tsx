import { Alert, Button } from "@mui/material";
import { Navigate } from "react-router";
import ProfileHeader from "../components/ProfileHeader";
import ProfileLoading from "../components/ProfileLoading";
import ProfilePosts from "../components/ProfilePosts";
import { useCurrentUser } from "../hooks/useCurrentUser";
import "./ProfilePage.css";

export default function ProfilePage() {
  const currentUser = useCurrentUser();

  if (currentUser.isPending) {
    return <ProfileLoading />;
  }

  if (currentUser.isError) {
    return (
      <main className="profile-page">
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => void currentUser.refetch()}
            >
              Повторить
            </Button>
          }
        >
          Не удалось загрузить профиль.
        </Alert>
      </main>
    );
  }

  if (!currentUser.data) {
    return <Navigate to="/login" replace />;
  }

  return (
    <main className="profile-page">
      <ProfileHeader
        user={currentUser.data}
        email={currentUser.data.email}
        canEdit
        emptyAbout="Расскажите немного о себе — это поможет мастерам и заказчикам лучше вас узнать."
      />
      <ProfilePosts userId={currentUser.data.id} isOwn />
    </main>
  );
}