"use strict";
const { Model } = require("sequelize");
module.exports = (sequelize, DataTypes) => {
  class Course extends Model {
    static associate(models) {
      // define association here
    }
  }
  Course.init(
    {
      title: DataTypes.STRING,
      description: DataTypes.STRING,
      duration: DataTypes.STRING,
      level: DataTypes.STRING,
      price: DataTypes.FLOAT,
      lessons: DataTypes.INTEGER,
      progress: DataTypes.INTEGER,
      isPublished: DataTypes.BOOLEAN,
      imageUrl: DataTypes.STRING, // <--- НОВОЕ ПОЛЕ ДЛЯ КАРТИНКИ
    },
    {
      sequelize,
      modelName: "Course",
    },
  );
  return Course;
};
