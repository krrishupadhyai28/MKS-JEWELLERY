import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import mediaService from "../../../services/mediaService";

function MediaLibrary() {
  const [loading, setLoading] = useState(true);
  const [folders, setFolders] = useState([]);
  const [assets, setAssets] = useState([]);
  const [activeFolder, setActiveFolder] = useState(null);
  const [search, setSearch] = useState("");
  const [folderName, setFolderName] = useState("");
  const [assetName, setAssetName] = useState("");
  const [assetUrl, setAssetUrl] = useState("");

  const loadFolders = async () => {
    const data = await mediaService.getFolders();
    setFolders(Array.isArray(data) ? data : []);
  };

  const loadAssets = async (folderId = activeFolder) => {
    const data = await mediaService.getAssets(folderId);
    setAssets(Array.isArray(data) ? data : []);
  };

  const refreshAll = async () => {
    try {
      setLoading(true);
      await loadFolders();
      await loadAssets(activeFolder);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load media library");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Media Library</h1>
        <p className="mt-2 text-gray-500">Create folders, upload assets, replace and search images.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-gray-900">Folders</h2>
          <div className="mt-3 flex gap-2">
            <input
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="New folder"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <button
              onClick={async () => {
                if (!folderName.trim()) return;
                await mediaService.createFolder({ name: folderName.trim() });
                setFolderName("");
                await loadFolders();
                toast.success("Folder created");
              }}
              className="rounded-lg bg-black px-3 py-2 text-sm text-white"
            >
              Add
            </button>
          </div>
          <ul className="mt-4 space-y-2">
            <li>
              <button
                onClick={async () => {
                  setActiveFolder(null);
                  await loadAssets(null);
                }}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                  activeFolder === null ? "bg-[#C9A227] text-white" : "border border-gray-200"
                }`}
              >
                All Assets
              </button>
            </li>
            {folders.map((folder) => (
              /* Replaced folder.folder_id with folder.id */
              <li key={folder.id}>
                <button
                  onClick={async () => {
                    /* Replaced folder.folder_id with folder.id */
                    setActiveFolder(folder.id);
                    await loadAssets(folder.id);
                  }}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                    /* Replaced folder.folder_id with folder.id */
                    activeFolder === folder.id ? "bg-[#C9A227] text-white" : "border border-gray-200"
                  }`}
                >
                  {/* Replaced folder.folder_name with folder.name */}
                  {folder.name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm lg:col-span-3">
          <div className="grid gap-3 md:grid-cols-3">
            <input
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder="Asset name"
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
            <input
              value={assetUrl}
              onChange={(e) => setAssetUrl(e.target.value)}
              placeholder="Asset URL"
              className="rounded-lg border border-gray-300 px-3 py-2 md:col-span-2"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={async () => {
                if (!assetName.trim() || !assetUrl.trim()) {
                  toast.error("Asset name and URL are required");
                  return;
                }
                await mediaService.uploadAsset({
                  folder_id: activeFolder,
                  name: assetName.trim(),
                  file_url: assetUrl.trim(),
                  mime_type: "image/jpeg",
                });
                setAssetName("");
                setAssetUrl("");
                await loadAssets(activeFolder);
                toast.success("Asset uploaded");
              }}
              className="rounded-lg bg-black px-4 py-2 text-sm text-white"
            >
              Upload
            </button>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search media"
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <button
              onClick={async () => {
                const found = await mediaService.searchAssets(search.trim());
                setAssets(Array.isArray(found) ? found : []);
              }}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
            >
              Search
            </button>
            <button onClick={refreshAll} className="rounded-lg border border-gray-300 px-4 py-2 text-sm">
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="mt-5 text-gray-500">Loading assets...</div>
          ) : assets.length === 0 ? (
            <div className="mt-5 text-gray-500">No assets found.</div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {assets.map((asset) => (
                <div key={asset.file_id} className="overflow-hidden rounded-xl border border-gray-200">
                  <img src={asset.file_url} alt={asset.file_name} className="h-40 w-full object-cover" />
                  <div className="p-3">
                    <p className="truncate text-sm font-semibold text-gray-900">{asset.file_name}</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={async () => {
                          await mediaService.replaceAsset(asset.file_id, {
                            file_url: asset.file_url,
                            alt_text: asset.alt_text || "",
                          });
                          toast.success("Asset refreshed");
                        }}
                        className="rounded-md border border-gray-300 px-2 py-1 text-xs"
                      >
                        Replace
                      </button>
                      <button
                        onClick={async () => {
                          await mediaService.deleteAsset(asset.file_id);
                          toast.success("Asset deleted");
                          await loadAssets(activeFolder);
                        }}
                        className="rounded-md border border-red-500 px-2 py-1 text-xs text-red-500"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MediaLibrary;