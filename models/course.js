"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Course extends Model {
    static associate(models) {
      Course.belongsTo(models.User, { foreignKey: "createdById", as: "creator" });
      Course.hasMany(models.Lesson, { foreignKey: "courseId", as: "courseLessons", onDelete: "CASCADE" });
      Course.hasMany(models.Test, { foreignKey: "courseId", as: "courseTests", onDelete: "CASCADE" });
      Course.hasMany(models.Enrollment, { foreignKey: "courseId", as: "enrollments" });
      Course.hasMany(models.DemoPurchase, { foreignKey: "courseId", as: "demoPurchases" });
    }
  }

  Course.init(
    {
      title: DataTypes.STRING,
      description: DataTypes.TEXT,
      category: DataTypes.STRING,
      duration: DataTypes.STRING,
      level: DataTypes.STRING,
      price: DataTypes.FLOAT,
      lessons: DataTypes.INTEGER,
      // Legacy field retained for compatibility. Personal progress is stored in LessonProgress.
      progress: DataTypes.INTEGER,
      contentStatus: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "in_progress", validate: { isIn: [["in_progress", "complete"]] } },
      isPublished: { type: DataTypes.BOOLEAN, defaultValue: false },
      isDeleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      deletionRequestStatus: { type: DataTypes.STRING(20), allowNull: true, defaultValue: null },
      deletionReason: { type: DataTypes.TEXT, allowNull: true },
      reviewStatus: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "approved" },
      moderationComment: { type: DataTypes.TEXT, allowNull: true },
      imageUrl: DataTypes.STRING,
      createdById: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      sequelize,
      modelName: "Course",
    },
  );

  return Course;
};
