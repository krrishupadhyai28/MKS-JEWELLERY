import ProfileSettings from "../../components/ProfileSettings/ProfileSettings";

function Profile() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
        <p className="mt-2 text-gray-500">Manage your personal information.</p>
      </div>

      <ProfileSettings />
    </div>
  );
}

export default Profile;
