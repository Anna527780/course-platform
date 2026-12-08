"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class AttemptAnswer extends Model {
    static associate(models) {
      AttemptAnswer.belongsTo(models.TestAttempt, { foreignKey: "attemptId", as: "attempt" });
      AttemptAnswer.belongsTo(models.Question, { foreignKey: "questionId", as: "question" });
    }
  }

  AttemptAnswer.init({
    attemptId: { type: DataTypes.INTEGER, allowNull: false },
    questionId: { type: DataTypes.INTEGER, allowNull: false },
    selectedOptionIds: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    isCorrect: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    awardedPoints: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 }
  }, { sequelize, modelName: "AttemptAnswer", indexes: [{ unique: true, fields: ["attemptId", "questionId"] }] });

  return AttemptAnswer;
};
