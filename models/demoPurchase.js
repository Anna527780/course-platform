"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class DemoPurchase extends Model {
    static associate(models) {
      DemoPurchase.belongsTo(models.User, { foreignKey: "userId", as: "student" });
      DemoPurchase.belongsTo(models.Course, { foreignKey: "courseId", as: "course" });
    }
  }

  DemoPurchase.init({
    userId: { type: DataTypes.INTEGER, allowNull: false },
    courseId: { type: DataTypes.INTEGER, allowNull: false },
    orderNumber: { type: DataTypes.STRING, allowNull: false, unique: true },
    amount: { type: DataTypes.FLOAT, allowNull: false },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: "RUB" },
    paymentMethod: { type: DataTypes.STRING, allowNull: false },
    status: { type: DataTypes.ENUM("paid"), allowNull: false, defaultValue: "paid" },
    paidAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, {
    sequelize,
    modelName: "DemoPurchase",
    indexes: [{ unique: true, fields: ["userId", "courseId"] }],
  });

  return DemoPurchase;
};
