*** Settings ***
    Documentation        验证 gateway.dbc 中 VehicleSpeedMsg.WheelSpeedFL（左前轮速）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN VehicleSpeedMsg.WheelSpeedFL 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 VehicleSpeedMsg.WheelSpeedFL（左前轮速）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_010] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / VehicleSpeedMsg (0x101)
    [Teardown]    Log    [TC_CAN_010] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.VehicleSpeedMsg.WheelSpeedFL
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.VehicleSpeedMsg}    ${CAN.Gateway.VehicleSpeedMsg.WheelSpeedFL}    >= 0
    Log    CAN.Gateway.VehicleSpeedMsg.WheelSpeedFL 断言通过: >= 0

*** Keywords ***
