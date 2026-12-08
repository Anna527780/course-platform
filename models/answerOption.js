"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class AnswerOption extends Model {
    static associate(models) {
      AnswerOption.belongsTo(models.Question, { foreignKey: "questionId", as: "question" });
    }
  }

  AnswerOption.init({
    questionId: { type: DataTypes.INTEGER, allowNull: false },
    text: { type: DataTypes.TEXT, allowNull: false },
    isCorrect: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 }
  }, { sequelize, modelName: "AnswerOption" });

  return AnswerOption;
};
