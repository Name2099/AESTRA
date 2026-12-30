
import { useState } from "react";
import Gallery from "./Gallery";
import Feed from "./Feed";

export default function FeedTabs({ searchTerm }) {
  const [activeTab, setActiveTab] = useState("all");

  const tabs = [
    { id: "all", name: "For You" },
    { id: "following", name: "Following" },
    { id: "trending", name: "Trending" },
  ];

  return (
    <div className="feed-container">
      <div className="feed-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={activeTab === tab.id ? "active" : ""}
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.name}
          </button>
        ))}
      </div>

      {activeTab === "all" ? (
        <Gallery searchTerm={searchTerm} />
      ) : (
        <Feed key={activeTab} type={activeTab} />
      )}
    </div>
  );
}
