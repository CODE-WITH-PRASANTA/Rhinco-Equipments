const BlogCategory = require('../models/BlogCategory');
const Blog = require('../models/Blog');
const { saveBase64Image } = require('../utils/saveBase64Image');
const { getCached, setCached, invalidateCache } = require('../utils/responseCache');

// @desc    Get all blog categories
// @route   GET /api/blog-categories
exports.getBlogCategories = async (req, res) => {
  try {
    const cacheKey = req.originalUrl || '/api/categories';
    const cached = getCached('categories', cacheKey);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
      return res.json(cached);
    }

    const [categories, blogCounts] = await Promise.all([
      BlogCategory.find().sort({ createdAt: -1 }).lean(),
      Blog.aggregate([
        {
          $group: {
            _id: { category: '$category', categoryId: '$categoryId' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const nameCountMap = new Map();
    const idCountMap = new Map();
    blogCounts.forEach((entry) => {
      if (entry._id?.category) {
        nameCountMap.set(entry._id.category, (nameCountMap.get(entry._id.category) || 0) + entry.count);
      }
      if (entry._id?.categoryId) {
        const idStr = String(entry._id.categoryId);
        idCountMap.set(idStr, (idCountMap.get(idStr) || 0) + entry.count);
      }
    });

    const categoriesWithCount = categories.map((cat) => {
      const byId = idCountMap.get(String(cat._id)) || 0;
      const byName = nameCountMap.get(cat.name) || 0;
      return {
        ...cat,
        postCount: Math.max(byId, byName),
      };
    });

    const payload = {
      success: true,
      count: categoriesWithCount.length,
      data: categoriesWithCount,
    };

    setCached('categories', cacheKey, payload, 60 * 1000);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json(payload);
  } catch (error) {
    console.error('Error fetching blog categories:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single blog category
// @route   GET /api/blog-categories/:id
exports.getBlogCategoryById = async (req, res) => {
  try {
    const category = await BlogCategory.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }
    const count = await Blog.countDocuments({
      $or: [{ category: category.name }, { categoryId: category._id }],
    });
    res.json({
      success: true,
      data: { ...category.toObject(), postCount: count },
    });
  } catch (error) {
    console.error('Error fetching category by id:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create new blog category
// @route   POST /api/blog-categories
exports.createBlogCategory = async (req, res) => {
  try {
    const { name, description, image, status } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required' });
    }

    const trimmedName = name.trim();

    // Check duplicate
    const existing = await BlogCategory.findOne({
      name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
    });

    if (existing) {
      return res.status(400).json({ success: false, message: 'Category with this name already exists' });
    }

    const slug = trimmedName
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const savedImage = await saveBase64Image(image, 'category', 'category');
    const newCategory = await BlogCategory.create({
      name: trimmedName,
      slug,
      description: description ? description.trim() : '',
      image: savedImage,
      status: status || 'Active',
    });

    invalidateCache('categories');

    res.status(201).json({
      success: true,
      message: 'Blog category created successfully',
      data: { ...newCategory.toObject(), postCount: 0 },
    });
  } catch (error) {
    console.error('Error creating blog category:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update blog category
// @route   PUT /api/blog-categories/:id
exports.updateBlogCategory = async (req, res) => {
  try {
    const { name, description, image, status } = req.body;

    const category = await BlogCategory.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    if (name && name.trim()) {
      const trimmedName = name.trim();
      const existing = await BlogCategory.findOne({
        _id: { $ne: req.params.id },
        name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
      });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Category name already taken' });
      }

      // If category name changed, update blogs using this category
      const oldName = category.name;
      category.name = trimmedName;
      category.slug = trimmedName
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');

      if (oldName !== trimmedName) {
        await Blog.updateMany({ category: oldName }, { category: trimmedName });
      }
    }

    if (description !== undefined) category.description = description.trim();
    if (image !== undefined) category.image = await saveBase64Image(image, 'category', 'category');
    if (status) category.status = status;

    await category.save();

    invalidateCache('categories');

    const count = await Blog.countDocuments({
      $or: [{ category: category.name }, { categoryId: category._id }],
    });

    res.json({
      success: true,
      message: 'Category updated successfully',
      data: { ...category.toObject(), postCount: count },
    });
  } catch (error) {
    console.error('Error updating blog category:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete blog category
// @route   DELETE /api/blog-categories/:id
exports.deleteBlogCategory = async (req, res) => {
  try {
    const category = await BlogCategory.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    await BlogCategory.findByIdAndDelete(req.params.id);

    invalidateCache('categories');

    res.json({
      success: true,
      message: 'Category deleted successfully',
      data: category,
    });
  } catch (error) {
    console.error('Error deleting blog category:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
