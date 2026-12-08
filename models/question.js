"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Question extends Model {
    static associate(models) {
      Question.belongsTo(models.Test, { foreignKey: "testId", as: "test" });
      Question.hasMany(models.AnswerOption, { foreignKey: "questionId", as: "options", onDelete: "CASCADE" });
      Question.hasMany(models.AttemptAnswer, { foreignKey: "questionId", as: "submittedAnswers" });
    }
  }

  Question.init({
    testId: { type: DataTypes.INTEGER, allowNull: false },
    text: { type: DataTypes.TEXT, allowNull: false },
    type: { type: DataTypes.ENUM("single", "multiple"), allowNull: false, defaultValue: "single" },
    points: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 1, validate: { min: 0.01 } },
    position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 }
  }, { sequelize, modelName: "Question", indexes: [{ unique: true, fields: ["testId", "position"] }] });

  return Question;
};
