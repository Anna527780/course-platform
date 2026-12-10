"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Certificate extends Model {
    static associate(models) {
      Certificate.belongsTo(models.User, { foreignKey: "userId", as: "student" });
      Certificate.belongsTo(models.Course, { foreignKey: "courseId", as: "course" });
      Certificate.belongsTo(models.User, { foreignKey: "issuedById", as: "issuer" });
    }
  }
  Certificate.init({
    userId: { type: DataTypes.INTEGER, allowNull: false },
    courseId: { type: DataTypes.INTEGER, allowNull: false },
    issuedById: { type: DataTypes.INTEGER, allowNull: false },
    certificateNumber: { type: DataTypes.STRING(40), allowNull: false, unique: true },
    recipientNameRu: { type: DataTypes.STRING(160), allowNull: false },
    recipientNameEn: { type: DataTypes.STRING(160), allowNull: false },
    courseTitle: { type: DataTypes.STRING(255), allowNull: false },
    courseTitleEn: { type: DataTypes.STRING(255), allowNull: false },
    completedAt: { type: DataTypes.DATE, allowNull: false },
    issuedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    lessonCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    passedTestCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    finalScore: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
  }, { sequelize, modelName: "Certificate", indexes: [{ unique: true, fields: ["userId", "courseId"] }] });
  return Certificate;
};
