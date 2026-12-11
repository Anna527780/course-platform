"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class SupportMessage extends Model {
    static associate(models) {
      SupportMessage.belongsTo(models.User, { foreignKey: "userId", as: "customer" });
      SupportMessage.belongsTo(models.User, { foreignKey: "senderId", as: "sender" });
    }
  }
  SupportMessage.init({
    userId: { type: DataTypes.INTEGER, allowNull: false },
    courseId: { type: DataTypes.INTEGER, allowNull: true },
    senderId: { type: DataTypes.INTEGER, allowNull: false },
    senderRole: { type: DataTypes.STRING(20), allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false },
    attachment: { type: DataTypes.JSON, allowNull: true },
    sticker: { type: DataTypes.STRING(32), allowNull: true },
    isPinned: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    reactions: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    isReadByUser: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isReadByAdmin: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isReadByTeacher: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  }, { sequelize, modelName: "SupportMessage", indexes: [{ fields: ["userId", "createdAt"] }] });
  return SupportMessage;
};
