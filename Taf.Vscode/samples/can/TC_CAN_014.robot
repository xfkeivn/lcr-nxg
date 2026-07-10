*** Settings ***
    Documentation        验证 gateway.dbc 中 BrakeMsg.ABSActive（ABS激活）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN BrakeMsg.ABSActive 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 BrakeMsg.ABSActive（ABS激活）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_014] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / BrakeMsg (0x102)
    [Teardown]    Log    [TC_CAN_014] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.BrakeMsg.ABSActive
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.BrakeMsg}    ${CAN.Gateway.BrakeMsg.ABSActive}    >= 0
    Log    CAN.Gateway.BrakeMsg.ABSActive 断言通过: >= 0

*** Keywords ***
