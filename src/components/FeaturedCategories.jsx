
const categories = [
  {
    name: "Fashion",
    query: "fashion",
    image: "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Architecture",
    query: "architecture",
    image: "https://images.unsplash.com/photo-1487958449943-2429e8be8625?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Nature",
    query: "nature",
    image: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Photography",
    query: "photography",
    image: "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Digital Art",
    query: "digital art",
    image: "https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Interiors",
    query: "interior",
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=600&auto=format&fit=crop&q=80",
  },
];

function FeaturedCategories({ setSearchTerm }) {
  const handleCategoryClick = (query) => {
    setSearchTerm(query);

    document.getElementById("discover")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <section className="featured-categories" id="explore">
      <div className="categories-heading">
        <div>
          <p className="categories-eyebrow">
            EXPLORE YOUR CREATIVITY
          </p>
          <h2>
            Discover by <span>category.</span>
          </h2>
        </div>

        <p className="categories-description">
          Every great idea begins with a spark.
          Find the inspiration that speaks to you.
        </p>
      </div>

      <div className="categories-grid">
        {categories.map((category, index) => (
          <button
            type="button"
            className="category-card"
            key={category.name}
            onClick={() =>
              handleCategoryClick(category.query)
            }
            style={{ "--card-index": index }}
          >
            <img
              src={category.image}
              alt={category.name}
              loading="lazy"
            />

            <div className="category-overlay">
              <span className="category-number">
                0{index + 1}
              </span>

              <div className="category-info">
                <h3>{category.name}</h3>
                <span className="category-arrow">↗</span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

export default FeaturedCategories;
